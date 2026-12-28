import { DurableObject } from "cloudflare:workers";

import * as auth from "@/db/auth-store.ts";
import { authMigrations } from "@/db/auth-store.ts";
import * as gameFeedback from "@/db/game-feedback-store.ts";
import { gameFeedbackMigrations } from "@/db/game-feedback-store.ts";
import * as highscore from "@/db/highscore-store.ts";
import { highscoreMigrations } from "@/db/highscore-store.ts";
import {
  drain,
  countUndelivered,
  nextRun,
  outboxMigration,
  revive,
  type Deliver,
  type OutboxSource,
} from "@/db/outbox.ts";
import * as player from "@/db/player-store.ts";
import { playerMigrations } from "@/db/player-store.ts";
import * as puzzle from "@/db/puzzle-store.ts";
import { puzzleMigrations } from "@/db/puzzle-store.ts";
import * as registry from "@/db/registry-store.ts";
import { registryMigrations } from "@/db/registry-store.ts";
import { migrate, type Exec, type Migration } from "@/db/sql.ts";
import { fromStarFlags } from "@/db/stars.ts";
import * as store from "@/db/store.ts";
import { getSolveLevel, type Level } from "@/game/levels.ts";
import type { StoredProgress } from "@/game/progress.ts";
import {
  gameFeedbackEmail,
  puzzleFeedbackEmail,
} from "@/server/feedback-email.ts";
import { getPuzzle, levelsOf } from "@/server/puzzles.ts";
import { readEnv } from "@/server/read-env.ts";
import { sendEmail, type OutgoingEmail } from "@/server/resend.ts";
import { submissionEmail } from "@/server/submission-email.ts";

/** A delivery call that takes longer is a failed delivery; the outbox retries it. */
const deliveryTimeoutMs = 5_000;

type ObjectConfig = {
  migrations: readonly Migration[];
  /** Kinds with pending rows also get the outbox's bookkeeping table. */
  hasOutbox: boolean;
  sources: readonly OutboxSource[];
  deliver: (ctx: DurableObjectState, table: string, row: Row) => Promise<void>;
};

type Row = Parameters<Deliver>[1];

/**
 * Wires a store module to its Durable Object: migrates on write and when a
 * written object wakes, answers reads on unwritten objects with empty, arms
 * and drains the outbox alarm.
 */
abstract class StoreObject extends DurableObject {
  protected readonly exec: Exec = (sql, ...params) =>
    this.ctx.storage.sql.exec(sql, ...params);
  readonly #config: ObjectConfig;
  readonly #migrations: readonly Migration[];

  constructor(
    ctx: DurableObjectState,
    env: Cloudflare.Env,
    config: ObjectConfig,
  ) {
    super(ctx, env);
    this.#config = config;
    // The outbox step goes first and stays first: versions are positions, so
    // appending it would collide with a later migration on existing objects.
    this.#migrations = config.hasOutbox
      ? [outboxMigration, ...config.migrations]
      : config.migrations;

    // A written object migrates first, so a new outbox source's table exists.
    if (config.sources.length > 0 && this.#current()) {
      const at = nextRun(this.exec, config.sources, Date.now());
      if (at !== null) {
        void ctx.blockConcurrencyWhile(() => ctx.storage.setAlarm(at));
      }
    }
  }

  protected isMigrated(): boolean {
    return (
      this.exec(
        "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'schema_version'",
      ).toArray().length > 0
    );
  }

  /** Brings an already-written object's tables up to date; false when it was never written. */
  #current(): boolean {
    if (!this.isMigrated()) return false;
    this.ctx.storage.transactionSync(() =>
      migrate(this.exec, this.#migrations),
    );
    return true;
  }

  /** Reads `fn` when the object was written, else `empty`. */
  protected read<T>(empty: T, fn: (exec: Exec) => T): T {
    return this.#current() ? fn(this.exec) : empty;
  }

  /**
   * Migrates then runs `fn` in one transaction, then arms the alarm for the
   * next deliverable row in the same synchronous turn.
   */
  protected async write<T>(fn: (exec: Exec) => T): Promise<T> {
    const result = this.ctx.storage.transactionSync(() => {
      migrate(this.exec, this.#migrations);
      return fn(this.exec);
    });
    const { sources } = this.#config;
    const at =
      sources.length > 0 ? nextRun(this.exec, sources, Date.now()) : null;
    const armed = at === null ? undefined : this.ctx.storage.setAlarm(at);
    await armed;
    return result;
  }

  /** Deletes when the object was written; an unwritten object stays unwritten. */
  protected remove(fn: (exec: Exec) => void): void {
    if (this.#current()) fn(this.exec);
  }

  async alarm(): Promise<void> {
    // Migrate first: a step may settle rows the constructor armed the alarm for.
    if (!this.#current()) return;
    const { sources, deliver } = this.#config;
    const result = await drain(this.exec, {
      sources,
      deliver: (table, row) => deliver(this.ctx, table, row),
      now: Date.now(),
    });
    // Log for now; OTEL arrives in step 6.
    if (result.error) console.error("outbox drain failed:", result.error);
    // Straight after the drain, no await between; never deleteAlarm.
    if (result.nextAt !== null) await this.ctx.storage.setAlarm(result.nextAt);
  }
}

const noDelivery: ObjectConfig["deliver"] = (_ctx, table) =>
  Promise.reject(new Error(`no delivery for ${table}`));

export class PuzzleDO extends StoreObject {
  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env, {
      migrations: puzzleMigrations,
      hasOutbox: true,
      sources: [
        { table: "solution", key: "id" },
        { table: "feedback", key: "id" },
      ],
      deliver: (durable, table, row) =>
        deliverPuzzleRow(durable, env, { table, row }),
    });
  }

  solve(input: puzzle.SolveInput): Promise<puzzle.SolveResult> {
    return this.write((exec) => puzzle.solve(exec, input));
  }

  /** Past solves from the old app; solutions given up on are tried again. */
  importSolves(input: puzzle.ImportInput): Promise<puzzle.ImportResult> {
    return this.write((exec) => {
      // Never feedback: reviving it would send old emails.
      revive(exec, { table: "solution", key: "id" });
      return puzzle.importSolves(exec, input);
    });
  }

  checkSolves(solves: puzzle.ImportInput["solves"]): puzzle.SolvesCheck {
    return this.read({ missing: solves.length, repeats: 0 }, (exec) =>
      puzzle.checkSolves(exec, solves),
    );
  }

  /** Solves not yet with their player and the ranking; wakes the alarm. */
  countUndelivered() {
    return this.read({ waiting: 0, dead: 0 }, (exec) =>
      countUndelivered(exec, { table: "solution", key: "id" }),
    );
  }

  importFeedback(
    feedback: Parameters<typeof puzzle.importFeedback>[1],
  ): Promise<void> {
    return this.write((exec) => puzzle.importFeedback(exec, feedback));
  }

  checkFeedback(
    feedback: Parameters<typeof puzzle.checkFeedback>[1],
  ): string[] {
    const missing = feedback.map(({ playerId }) => playerId);
    return this.read(missing, (exec) => puzzle.checkFeedback(exec, feedback));
  }

  sendFeedback(input: puzzle.FeedbackInput): Promise<puzzle.FeedbackResult> {
    return this.write((exec) => puzzle.sendFeedback(exec, input));
  }

  latestRating(playerId: string) {
    return this.read(undefined, (exec) => puzzle.latestRating(exec, playerId));
  }

  listBestSolves(level: Level, stored: { full: Level; flash: Level }) {
    return this.read([], (exec) => puzzle.listBestSolves(exec, level, stored));
  }

  listPathGroups(board: puzzle.LevelBoard) {
    return this.read([], (exec) => puzzle.listPathGroups(exec, board));
  }

  readOwnPaths(playerId: string, board: puzzle.LevelBoard) {
    return this.read({ found: [], latest: null }, (exec) =>
      puzzle.readOwnPaths(exec, { playerId, ...board }),
    );
  }

  readOwnFlashPaths(playerId: string, skip: number) {
    return this.read([], (exec) =>
      puzzle.readOwnFlashPaths(exec, { playerId, skip }),
    );
  }

  readSolution(id: string) {
    return this.read(undefined, (exec) => puzzle.readSolution(exec, id));
  }

  /** Delivers what's due now; the e2e seeding settles its projections with it. */
  flushOutbox(): Promise<void> {
    return this.alarm();
  }
}

export class PlayerDO extends StoreObject {
  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env, {
      migrations: playerMigrations,
      hasOutbox: true,
      sources: [{ table: "registration", key: "id" }],
      deliver: deliverRegistration,
    });
  }

  getProfile(): player.Profile | null {
    return this.read(null, player.getProfile);
  }

  patchProfile(patch: player.ProfilePatch): Promise<void> {
    return this.write((exec) => player.patchProfile(exec, patch));
  }

  /** A first pick also names the player on the all-time ranking. */
  async setName(name: string): Promise<boolean> {
    const isSet = await this.write((exec) => player.setName(exec, name));
    if (isSet) {
      // A hex id is the player id itself (`store.player` uses `idFromString`).
      const playerId = this.ctx.id.name ?? this.ctx.id.toString();
      try {
        await store.highscore().setPlayerName(playerId, name);
      } catch (error) {
        // Cosmetic: the next solve names the ranking row.
        console.error("naming the ranking failed:", error);
      }
    }
    return isSet;
  }

  /** Drops the record, for the e2e suite's teardown; the next write starts over. */
  wipe(): Promise<void> {
    return this.ctx.storage.deleteAll();
  }

  importPlayer(input: player.PlayerImport): Promise<void> {
    return this.write((exec) => {
      revive(exec, { table: "registration", key: "id" });
      player.importPlayer(exec, input);
    });
  }

  checkPlayer(
    expected: Parameters<typeof player.checkPlayer>[1],
  ): player.PlayerCheck {
    const missing = {
      isNameWrong: Boolean(expected.player.name),
      missingSessions: expected.sessions.length,
      isUnregistered: true,
      isProfileWrong: player.isProfileWrong({}, expected.player),
    };
    return this.read(missing, (exec) => player.checkPlayer(exec, expected));
  }

  createSession(session: player.Session): Promise<void> {
    return this.write((exec) => player.createSession(exec, session));
  }

  getSession(id: string): player.Session | null {
    return this.read(null, (exec) => player.getSession(exec, id));
  }

  listSessions(): player.Session[] {
    return this.read([], player.listSessions);
  }

  deleteSession(id: string): void {
    this.remove((exec) => player.deleteSession(exec, id));
  }

  projectSolve(row: player.SolveProjection): Promise<void> {
    return this.write((exec) => player.projectSolve(exec, row));
  }

  projectRated(row: player.FeedbackProjection): Promise<void> {
    return this.write((exec) => player.projectRated(exec, row));
  }

  readProgress(): StoredProgress {
    return this.read(
      { best: [], stars: [], flash: [], rated: [] },
      player.readProgress,
    );
  }
}

export class HighscoreDO extends StoreObject {
  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env, {
      migrations: highscoreMigrations,
      hasOutbox: false,
      sources: [],
      deliver: noDelivery,
    });
  }

  /** The solve's ranking, and the name it was made under, which the first one keeps. */
  projectSolve(
    row: highscore.HighscoreSolve & { name: string },
  ): Promise<void> {
    return this.write((exec) => {
      highscore.projectSolve(exec, row);
      highscore.setPlayerName(exec, row.playerId, row.name);
    });
  }

  setPlayerName(playerId: string, name: string): Promise<void> {
    return this.write((exec) => highscore.setPlayerName(exec, playerId, name));
  }

  importPlayerNames(
    players: Parameters<typeof highscore.importPlayerNames>[1],
  ): Promise<void> {
    return this.write((exec) => highscore.importPlayerNames(exec, players));
  }

  compareScores(
    scores: Parameters<typeof highscore.compareScores>[1],
  ): highscore.ScoresCheck {
    const missing = {
      lower: scores.map(({ playerId }) => playerId),
      higher: [],
    };
    return this.read(missing, (exec) => highscore.compareScores(exec, scores));
  }

  listWrongNames(
    players: Parameters<typeof highscore.listWrongNames>[1],
  ): string[] {
    const missing = players.map(({ id }) => id);
    return this.read(missing, (exec) =>
      highscore.listWrongNames(exec, players),
    );
  }

  readTop(level: Level, limit: number): highscore.HighscoreRow[] {
    return this.read([], (exec) => highscore.readTop(exec, level, limit));
  }

  readPlayer(playerId: string, level: Level) {
    return this.read(null, (exec) =>
      highscore.readPlayer(exec, playerId, level),
    );
  }
}

/** The auth directory: Auth0 subs and imported Deno sessions to player ids. */
export class AuthDO extends StoreObject {
  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env, {
      migrations: authMigrations,
      hasOutbox: false,
      sources: [],
      deliver: noDelivery,
    });
  }

  linkSub(sub: string, playerId: string): Promise<string> {
    return this.write((exec) => auth.linkSub(exec, sub, playerId));
  }

  findSub(sub: string): string | undefined {
    return this.read(undefined, (exec) => auth.findSub(exec, sub));
  }

  subsOf(playerId: string): string[] {
    return this.read([], (exec) => auth.subsOf(exec, playerId));
  }

  linkLegacySession(id: string, playerId: string): Promise<string> {
    return this.write((exec) => auth.linkLegacySession(exec, id, playerId));
  }

  importDirectory(input: auth.DirectoryImport): Promise<void> {
    return this.write((exec) => auth.importDirectory(exec, input));
  }

  checkDirectory(expected: auth.DirectoryImport): auth.DirectoryCheck {
    const missing = {
      logins: expected.logins.map(({ playerId }) => playerId),
      sessions: expected.sessions.map(({ playerId }) => playerId),
    };
    return this.read(missing, (exec) => auth.checkDirectory(exec, expected));
  }

  findLegacySession(id: string): string | undefined {
    return this.read(undefined, (exec) => auth.findLegacySession(exec, id));
  }

  unlinkLegacySession(id: string): void {
    this.remove((exec) => auth.unlinkLegacySession(exec, id));
  }

  saveOAuthState(
    input: Parameters<typeof auth.saveOAuthState>[1],
  ): Promise<void> {
    return this.write((exec) => auth.saveOAuthState(exec, input));
  }

  /** One-time: a second consume finds nothing. */
  consumeOAuthState(
    state: string,
    now: number,
  ): Promise<auth.OAuthState | undefined> {
    return this.write((exec) => auth.consumeOAuthState(exec, state, now));
  }
}

export class RegistryDO extends StoreObject {
  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env, {
      migrations: registryMigrations,
      hasOutbox: false,
      sources: [],
      deliver: noDelivery,
    });
  }

  register(input: Parameters<typeof registry.register>[1]): Promise<void> {
    return this.write((exec) => registry.register(exec, input));
  }

  listPlayers(input: Parameters<typeof registry.listPlayers>[1]) {
    return this.read([], (exec) => registry.listPlayers(exec, input));
  }
}

export class FeedbackDO extends StoreObject {
  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env, {
      migrations: gameFeedbackMigrations,
      hasOutbox: true,
      sources: [
        { table: "feedback", key: "id" },
        { table: "submission", key: "id" },
      ],
      deliver: (_ctx, table, row) => deliverInbox(env, { table, row }),
    });
  }

  importFeedback(
    feedback: Parameters<typeof gameFeedback.importFeedback>[1],
  ): Promise<void> {
    return this.write((exec) => gameFeedback.importFeedback(exec, feedback));
  }

  checkFeedback(
    feedback: Parameters<typeof gameFeedback.checkFeedback>[1],
  ): string[] {
    const missing = feedback.map(({ playerId }) => playerId);
    return this.read(missing, (exec) =>
      gameFeedback.checkFeedback(exec, feedback),
    );
  }

  sendGameFeedback(
    input: gameFeedback.GameFeedbackInput,
  ): Promise<gameFeedback.GameFeedbackResult> {
    return this.write((exec) => gameFeedback.sendGameFeedback(exec, input));
  }

  sendSubmission(
    input: gameFeedback.SubmissionInput,
  ): Promise<gameFeedback.GameFeedbackResult> {
    return this.write((exec) => gameFeedback.sendSubmission(exec, input));
  }
}

async function withTimeout<T>(call: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error("delivery timed out")),
      deliveryTimeoutMs,
    );
  });
  try {
    return await Promise.race([call, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

async function deliverPuzzleRow(
  ctx: DurableObjectState,
  env: Cloudflare.Env,
  { table, row }: { table: string; row: Row },
): Promise<void> {
  if (table === "solution") return deliverSolution(ctx, row);
  if (table !== "feedback") throw new Error(`no delivery for ${table}`);

  const slug = ctx.id.name;
  if (slug === undefined) throw new Error("a PuzzleDO is reached by slug");
  // Each runs whether or not the other fails; both are safe to repeat on a retry.
  await Promise.all([
    deliverRating(slug, row),
    emailPuzzleFeedback(env, slug, row),
  ]);
}

/** A rating marks the puzzle rated on its player; a message alone doesn't reach them. */
async function deliverRating(slug: string, row: Row): Promise<void> {
  if (row.difficulty === null && row.liked === null) return;
  await withTimeout(
    store
      .player(String(row.player_id))
      .projectRated({ id: String(row.id), slug, hasRating: true }),
  );
}

async function emailPuzzleFeedback(
  env: Cloudflare.Env,
  slug: string,
  row: Row,
): Promise<void> {
  const named = await getPuzzle(slug);
  const email = puzzleFeedbackEmail(named?.name ?? slug, slug, {
    ...feedbackFields(row),
    difficulty: nullable(row.difficulty),
    liked: row.liked === null ? null : Number(row.liked),
  });
  await emailFeedback(env, `puzzle-${slug}-${String(row.id)}`, email);
}

async function deliverInbox(
  env: Cloudflare.Env,
  { table, row }: { table: string; row: Row },
): Promise<void> {
  if (table === "submission") {
    const email = submissionEmail({
      name: nullable(row.name),
      reply_to: nullable(row.reply_to),
      message: String(row.message),
      puzzle_name: String(row.puzzle_name),
      puzzle_slug: String(row.puzzle_slug),
      min_moves: Number(row.min_moves),
      markdown: String(row.markdown),
    });
    await emailFeedback(env, `submission-${String(row.id)}`, email);
    return;
  }
  if (table !== "feedback") throw new Error(`no delivery for ${table}`);
  const email = gameFeedbackEmail({
    ...feedbackFields(row),
    page: nullable(row.page),
  });
  await emailFeedback(env, `game-${String(row.id)}`, email);
}

function nullable(value: Row[string] | undefined): string | null {
  return value === null || value === undefined ? null : String(value);
}

function feedbackFields(row: Row) {
  return {
    name: nullable(row.name),
    message: nullable(row.message),
    reply_to: nullable(row.reply_to),
    source: String(row.source),
  };
}

/** Sends one inbox email (feedback or a submission); only production sends, dev and previews just store. */
async function emailFeedback(
  env: Cloudflare.Env,
  idempotencyKey: string,
  email: Omit<OutgoingEmail, "to" | "idempotencyKey">,
): Promise<void> {
  if (readEnv().appEnvironment !== "production") return;
  if (!env.RESEND_API_KEY) throw new Error("RESEND_API_KEY is not set");
  if (!env.SUBMISSIONS_EMAIL) throw new Error("SUBMISSIONS_EMAIL is not set");
  const to = env.SUBMISSIONS_EMAIL;
  await withTimeout(
    sendEmail(env.RESEND_API_KEY, { ...email, to, idempotencyKey }),
  );
}

/** A solution goes to its player's projection and the all-time ranking. */
async function deliverSolution(
  ctx: DurableObjectState,
  row: Row,
): Promise<void> {
  const slug = ctx.id.name;
  if (slug === undefined) throw new Error("a PuzzleDO is reached by slug");
  const playerId = String(row.player_id);
  const stars = fromStarFlags({
    solve: Number(row.solve),
    perfect: Number(row.perfect),
    first: Number(row.first),
    flash: Number(row.flash),
  });

  const level = row.level === null ? null : (String(row.level) as Level);
  const flash = row.flash === 1;

  await Promise.all([
    withTimeout(
      store.player(playerId).projectSolve({
        id: String(row.id),
        slug,
        moveCount: Number(row.move_count),
        flash,
        level,
        stars,
        at: Number(row.created_at),
      }),
    ),
    withTimeout(
      store.highscore().projectSolve({
        playerId,
        slug,
        level: getSolveLevel({ level, flash }, levelsOf(slug)),
        stars,
        name: String(row.name),
      }),
    ),
  ]);
}

/** A new player is appended to the registry once. */
async function deliverRegistration(
  ctx: DurableObjectState,
  table: string,
): Promise<void> {
  if (table !== "registration") throw new Error(`no delivery for ${table}`);
  const legacy = ctx.id.name !== undefined;
  // The row has no timestamp: the registry's own first-seen wins on a redelivery.
  await withTimeout(
    store.registry().register({
      playerId: ctx.id.name ?? ctx.id.toString(),
      legacy,
      at: Date.now(),
    }),
  );
}
