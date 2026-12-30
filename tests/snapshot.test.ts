import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { addEvent, addPerson, issue, openDb } from "../server/db.ts";

const script = join(import.meta.dirname, "../scripts/snapshot.mjs");
function sandbox(t: TestContext) {
  const cwd = mkdtempSync(join(tmpdir(), "kit-snapshot-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const data = join(cwd, ".data");
  const store = join(data, "kit.sqlite");
  function run(status: number, ...args: string[]) {
    const result = spawnSync(process.execPath, [script, ...args], { cwd, encoding: "utf8" });
    assert.equal(result.status, status, result.stderr);
  }
  function seed(wal = false) {
    mkdirSync(data);
    const db = openDb(store);
    if (wal) db.exec("PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0");
    const person = addPerson(db, addEvent(db, "Sprint"), "Organizer", "ADMIN");
    issue(db, person, "invite");
    issue(db, person, "session");
    return db;
  }
  return { cwd, data, store, run, seed };
}

test("online backup includes committed WAL data only, strips access and restores into fresh storage", (t) => {
  const original = sandbox(t);
  const fresh = sandbox(t);
  using db = original.seed(true);
  const hashes = db.prepare("SELECT hash FROM access ORDER BY hash").all();
  assert.equal(hashes.length, 2);
  db.exec("BEGIN IMMEDIATE; UPDATE events SET name='Uncommitted'");
  original.run(0, "backup", "snapshot.sqlite");
  db.exec("ROLLBACK");
  assert.deepEqual(db.prepare("SELECT hash FROM access ORDER BY hash").all(), hashes);

  const snapshot = join(original.cwd, "snapshot.sqlite");
  const bytes = readFileSync(snapshot);
  for (const { hash } of hashes) assert.ok(!bytes.includes(String(hash)));
  fresh.run(0, "restore", snapshot);
  assert.deepEqual(readFileSync(snapshot), bytes);
  assert.deepEqual(readdirSync(original.cwd).sort(), [".data", "snapshot.sqlite"]);
  assert.deepEqual(readdirSync(fresh.data), ["kit.sqlite"]);
  for (const file of [snapshot, fresh.store]) {
    if (process.platform !== "win32") assert.equal(statSync(file).mode & 0o077, 0);
    using copy = new DatabaseSync(file, { readOnly: true });
    assert.equal(copy.prepare("SELECT name FROM events").get()!.name, "Sprint");
    assert.equal(copy.prepare("SELECT name FROM people").get()!.name, "Organizer");
    assert.equal(copy.prepare("SELECT 1 FROM access").get(), undefined);
  }
  original.run(1, "backup", snapshot);
  assert.deepEqual(readFileSync(snapshot), bytes);
  const restored = readFileSync(fresh.store);
  fresh.run(1, "restore", snapshot);
  assert.deepEqual(readFileSync(fresh.store), restored);
});

test("missing input, invalid arguments and stale SQLite sidecars never create a database", (t) => {
  const original = sandbox(t);
  const fresh = sandbox(t);
  original.run(1, "backup", "missing.sqlite");
  original.run(1, "restore", "missing.sqlite");
  assert.deepEqual(readdirSync(original.cwd), []);
  original.seed().close();
  const before = readFileSync(original.store);
  original.run(1, "backup", "copy.sqlite", "extra");
  original.run(1, "backup", ".data/kit.sqlite-journal");
  original.run(0, "backup", "copy.sqlite");
  assert.deepEqual(readFileSync(original.store), before);
  assert.deepEqual(readdirSync(original.data), ["kit.sqlite"]);
  mkdirSync(fresh.data);
  writeFileSync(fresh.store + "-wal", "preserve");
  fresh.run(1, "restore", join(original.cwd, "copy.sqlite"));
  assert.deepEqual(readdirSync(fresh.data), ["kit.sqlite-wal"]);
  assert.equal(readFileSync(fresh.store + "-wal", "utf8"), "preserve");
});

test("backup checks access records before deleting them and cleans up failed copies", (t) => {
  const source = sandbox(t);
  using db = source.seed();
  db.exec("PRAGMA ignore_check_constraints=ON; UPDATE access SET kind='invalid' WHERE kind='invite'");
  source.run(1, "backup", "invalid.sqlite");
  assert.deepEqual(readdirSync(source.cwd), [".data"]);
  assert.equal(db.prepare("SELECT count(*) AS n FROM access").get()!.n, 2);
});

test("refuses unsanitized restores, wrong versions, schema drift and corrupt records", (t) => {
  const fresh = sandbox(t);
  for (const change of [
    "",
    "PRAGMA user_version=2",
    "ALTER TABLE teams ADD COLUMN unexpected TEXT",
    "PRAGMA foreign_keys=OFF; DELETE FROM events",
    "PRAGMA ignore_check_constraints=ON; UPDATE events SET open=9",
  ]) {
    const source = sandbox(t);
    using db = source.seed();
    if (change) {
      db.exec("DELETE FROM access; " + change);
      source.run(1, "backup", "invalid.sqlite");
      assert.deepEqual(readdirSync(source.cwd), [".data"]);
    }
    fresh.run(1, "restore", source.store);
  }
  const corrupt = join(fresh.cwd, "corrupt.sqlite");
  writeFileSync(corrupt, "not a database");
  fresh.run(1, "restore", corrupt);
  assert.deepEqual(readdirSync(fresh.cwd), ["corrupt.sqlite"]);
});
