import { linkSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { backup, DatabaseSync } from "node:sqlite";
import { isDeepStrictEqual } from "node:util";

const stat = (path) => lstatSync(path, { throwIfNoEntry: false });
const schema = (db) =>
  db.prepare("SELECT type,name,tbl_name,sql FROM sqlite_schema ORDER BY type,name").all();

function verify(db, expected, requireClean) {
  if (
    db.prepare("PRAGMA user_version").get().user_version !== 1 ||
    !isDeepStrictEqual(schema(db), expected)
  ) {
    throw Error("Unsupported Kit schema");
  }
  if (
    db.prepare("PRAGMA integrity_check(1)").get().integrity_check !== "ok" ||
    db.prepare("PRAGMA foreign_key_check").get()
  ) {
    throw Error("Kit database failed integrity checks");
  }
  if (requireClean && db.prepare("SELECT 1 FROM access LIMIT 1").get()) {
    throw Error("Refusing a snapshot containing invitations or sessions");
  }
}

function finishCopy(path, expected, restore) {
  using copy = new DatabaseSync(path);
  copy.exec("PRAGMA trusted_schema=OFF; PRAGMA journal_mode=DELETE");
  if (!restore) {
    // Check the writable copy before removing any potentially invalid records.
    verify(copy, expected, false);
    // Rebuild the file so discarded pages cannot carry old access hashes either.
    copy.exec("PRAGMA secure_delete=ON; DELETE FROM access; VACUUM");
  }
  verify(copy, expected, true);
}

async function snapshot([command, file, ...extra]) {
  if (!["backup", "restore"].includes(command) || !file?.trim() || extra.length) {
    throw Error("Usage: node scripts/snapshot.mjs backup <output-file> | restore <source>");
  }
  process.umask(0o077);
  const restore = command === "restore";
  const store = resolve(".data/kit.sqlite");
  const source = restore ? resolve(file) : store;
  const target = restore ? store : resolve(file);
  const data = stat(".data");
  if (data?.isSymbolicLink() || !stat(source)?.isFile()) {
    throw Error("Expected a regular source file and a non-symlink .data directory");
  }
  if (
    /-(wal|shm|journal)$/i.test(target) ||
    ["", "-wal", "-shm", "-journal"].some((suffix) => stat(target + suffix))
  ) {
    throw Error("Refusing an existing destination or SQLite sidecar");
  }

  using reference = new DatabaseSync(":memory:");
  reference.exec(readFileSync(new URL("../server/schema.sql", import.meta.url), "utf8"));
  const expected = schema(reference);
  using input = new DatabaseSync(source, { readOnly: true });
  // Pin validation and the online backup to the same committed snapshot.
  input.exec("PRAGMA trusted_schema=OFF; BEGIN");
  verify(input, expected, restore);

  const createData = restore && !data;
  const stage = mkdtempSync(join(createData ? "." : dirname(target), ".kit-snapshot-"));
  try {
    const path = join(stage, "copy.sqlite");
    await backup(input, path);
    finishCopy(path, expected, restore);
    if (createData) mkdirSync(".data", { mode: 0o700 });
    linkSync(path, target); // Atomic create only, even if another operator won the race.
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

try {
  await snapshot(process.argv.slice(2));
  console.log("Snapshot complete. Invitations and sessions are excluded.");
} catch (error) {
  console.error("Snapshot failed:", error.message);
  process.exitCode = 1;
}
