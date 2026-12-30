import { dataPath, openDb, replaceInvitation, transaction } from "./db.ts";

const [name, personId] = process.argv.slice(2);
if (!name) throw Error('Usage: npm run reissue -- "Event name" [member-id]');
const db = openDb(dataPath());
try {
  const event = db.prepare("SELECT id FROM events WHERE name=?").get(name);
  if (!event) throw Error("Unknown event");
  if (!personId) {
    console.table(db.prepare("SELECT id,name,role FROM people WHERE eventId=?").all(event.id));
  } else {
    const token = transaction(db, () => {
      if (!db.prepare("SELECT 1 FROM people WHERE eventId=? AND id=?").get(event.id, personId))
        throw Error("Unknown member");
      return replaceInvitation(db, personId);
    });
    console.log("Existing access revoked. New one-time token (24h):\n" + token);
  }
} finally {
  db.close();
}
