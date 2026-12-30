import { addEvent, addPerson, dataPath, issue, openDb, transaction } from "./db.ts";

// Only an operator with local access can initialize an event or restore access.
const [name, ...tracks] = process.argv.slice(2).map((x) => x.trim());
if (
  !name ||
  name.length > 100 ||
  tracks.some((t) => !t || t.length > 80) ||
  new Set(tracks).size !== tracks.length
) {
  throw Error('Usage: npm run bootstrap -- "Event name" "Track one" "Track two"');
}
const db = openDb(dataPath());
try {
  const token = transaction(db, () => {
    const exists = db.prepare("SELECT 1 FROM events WHERE name=?").get(name);
    if (exists) throw Error("Event already exists. Use the reissue command for a returning member.");
    const eventId = addEvent(db, name, tracks.length ? tracks : undefined);
    return issue(db, addPerson(db, eventId, "Organizer", "ADMIN"), "invite");
  });
  console.log("One-time organizer token (24h). Keep it private:\n" + token);
} finally {
  db.close();
}
