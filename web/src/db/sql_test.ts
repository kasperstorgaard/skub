import { assertEquals } from "@std/assert";
import { Database } from "bun:sqlite";
import { test } from "bun:test";

import { migrate } from "./sql.ts";

test("a fresh db migrates to the latest version", () => {
  const db = new Database(":memory:");

  migrate(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    [
      ["CREATE TABLE a (x INTEGER)"],
      ["ALTER TABLE a ADD COLUMN y INTEGER", "CREATE TABLE b (z INTEGER)"],
    ],
  );

  const result = db.query("SELECT version FROM schema_version").all();
  assertEquals(result, [{ version: 2 }]);
});

test("a second run changes nothing", () => {
  const db = new Database(":memory:");
  const migrations = [
    ["CREATE TABLE a (x INTEGER)"],
    ["CREATE TABLE b (z INTEGER)"],
  ];
  migrate(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    migrations,
  );
  const before = db.query("SELECT * FROM sqlite_master").all();

  migrate(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    migrations,
  );

  const result = db.query("SELECT * FROM sqlite_master").all();
  assertEquals(result, before);
});

test("a db at version 1 gets only the later migrations", () => {
  const db = new Database(":memory:");
  migrate(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    [["CREATE TABLE a (x INTEGER)"]],
  );

  migrate(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    [["CREATE TABLE a (x INTEGER)"], ["CREATE TABLE b (z INTEGER)"]],
  );

  const result = db
    .query("SELECT name FROM sqlite_master WHERE name = 'b'")
    .all();
  assertEquals(result, [{ name: "b" }]);
});

test("a db ahead of the code keeps its version", () => {
  const db = new Database(":memory:");
  migrate(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    [["CREATE TABLE a (x INTEGER)"], ["CREATE TABLE b (z INTEGER)"]],
  );

  migrate(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    [["CREATE TABLE a (x INTEGER)"]],
  );

  const result = db.query("SELECT version FROM schema_version").all();
  assertEquals(result, [{ version: 2 }]);
});

test("a db with every table dropped migrates again from scratch", () => {
  const db = new Database(":memory:");
  const migrations = [["CREATE TABLE a (x INTEGER)"]];
  migrate(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    migrations,
  );
  db.run("DROP TABLE a");
  db.run("DROP TABLE schema_version");

  migrate(
    (sql, ...p) => ({
      toArray: () => db.query<never, typeof p>(sql).all(...p),
    }),
    migrations,
  );

  const result = db
    .query("SELECT name FROM sqlite_master WHERE name = 'a'")
    .all();
  assertEquals(result, [{ name: "a" }]);
});
