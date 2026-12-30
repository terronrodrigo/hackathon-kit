import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync } from "node:fs";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { Person, Role, View } from "../shared.ts";

export type Db = DatabaseSync;
export type Actor = Person & { eventId: string };
export type Event = View["event"] & { id: string };
export const id = randomUUID;
export function transaction<T>(db: Db, run: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = run();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function openDb(path: string) {
  const db = new DatabaseSync(path);
  db.exec("PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000; PRAGMA trusted_schema=OFF");
  transaction(db, () => {
    const version = db.prepare("PRAGMA user_version").get()!.user_version;
    if (version === 0) db.exec(readFileSync(new URL("schema.sql", import.meta.url), "utf8"));
    else if (version !== 1) throw Error("Unsupported storage version");
  });
  return db;
}
export function dataPath() {
  process.umask(0o077);
  mkdirSync(".data", { mode: 0o700, recursive: true });
  return ".data/kit.sqlite";
}
export function addEvent(db: Db, name: string, challenges = ["Open track"]) {
  const eventId = id();
  const criteria = [
    { id: "impact", name: "Impact", weight: 40 },
    { id: "execution", name: "Execution", weight: 35 },
    { id: "originality", name: "Originality", weight: 25 },
  ];
  db.prepare("INSERT INTO events VALUES (?,?,?,1,?,?)").run(
    eventId,
    name,
    new Date(Date.now() + 7 * 86400000).toISOString(),
    JSON.stringify(challenges),
    JSON.stringify(criteria),
  );
  return eventId;
}
export function eventInfo(db: Db, eventId: string): Event {
  const row = db.prepare("SELECT * FROM events WHERE id=?").get(eventId)!;
  return {
    id: eventId,
    name: String(row.name),
    deadline: String(row.deadline),
    open: Boolean(row.open),
    criteria: JSON.parse(String(row.criteria)),
    challenges: JSON.parse(String(row.challenges)),
  };
}
export function addPerson(
  db: Db,
  eventId: string,
  name: string,
  role: Role,
  teamId: string | null = null,
) {
  const personId = id();
  db.prepare("INSERT INTO people VALUES (?,?,?,?,?)").run(eventId, personId, name, role, teamId);
  return personId;
}
const digest = (token: string) => createHash("sha256").update(token).digest("hex");
export function issue(db: Db, personId: string, kind: "invite" | "session") {
  const token = randomBytes(32).toString("base64url");
  const expires = Date.now() + (kind === "invite" ? 24 : 12) * 3600000;
  db.prepare("DELETE FROM access WHERE expires<=? OR (personId=? AND kind=?)").run(
    Date.now(),
    personId,
    kind,
  );
  db.prepare("INSERT INTO access VALUES (?,?,?,?)").run(digest(token), personId, kind, expires);
  return token;
}
// Call only inside a transaction after authorizing the target membership.
export function replaceInvitation(db: Db, personId: string) {
  db.prepare("DELETE FROM access WHERE personId=?").run(personId);
  return issue(db, personId, "invite");
}
export function consumeInvite(db: Db, token: string) {
  const row = db
    .prepare("DELETE FROM access WHERE hash=? AND kind='invite' AND expires>? RETURNING personId")
    .get(digest(token), Date.now());
  return row ? String(row.personId) : null;
}
export function actor(db: Db, token: string) {
  return db
    .prepare(
      "SELECT p.* FROM people p JOIN access a ON p.id=a.personId WHERE a.hash=? AND a.kind='session' AND a.expires>?",
    )
    .get(digest(token), Date.now()) as Actor | undefined;
}
export function revoke(db: Db, token: string) {
  db.prepare("DELETE FROM access WHERE kind='session' AND hash=?").run(digest(token));
}
