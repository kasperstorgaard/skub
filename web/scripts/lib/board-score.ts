// oxlint-disable skub/use-at-alias -- scripts/ is outside the @/ alias
import {
  type BoundCtx,
  compositeScore,
  type Metrics,
} from "../../src/game/scoring.ts";

type Scorable = { routes: Metrics[]; ctx: BoundCtx };

/** Composite score of every route, at the current calibration. */
const routeScores = (board: Scorable): number[] =>
  board.routes.map((route) => compositeScore(route, board.ctx));

/** Headline score: the mean route score. */
export const boardScore = (board: Scorable): number => {
  const scores = routeScores(board);
  return scores.reduce((sum, score) => sum + score, 0) / scores.length;
};

/** Worst route — the outlier detector curation filters on. */
export const worstRoute = (board: Scorable): number =>
  Math.min(...routeScores(board));
