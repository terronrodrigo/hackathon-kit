import { addEvent, addPerson, id, transaction, type Db } from "./db.ts";

export function seedDemo(db: Db) {
  transaction(db, () => {
    const tracks = ["Accessible cities", "Climate resilience", "Learning tools"];
    const event = addEvent(db, "Open City Sprint", tracks);
    addPerson(db, event, "Morgan", "ADMIN");
    const mentors = ["Taylor", "Casey"].map((n) => addPerson(db, event, n, "MENTOR"));
    addPerson(db, event, "Jordan", "JUDGE");
    addPerson(db, event, "Robin", "JUDGE");
    const groups = [
      ["Wayfinder", "Sam", "Alex", "Map step-free routes between community spaces."],
      ["Field Notes", "River", "Noa", "Share neighborhood temperature readings with local planners."],
      ["Open Studio", "Sky", "Kim", ""],
    ];
    groups.forEach(([name, a, b, description], i) => {
      const team = id();
      db.prepare("INSERT INTO teams(eventId,id,name,challenge) VALUES (?,?,?,?)").run(
        event,
        team,
        name,
        tracks[i],
      );
      for (const member of [a, b]) addPerson(db, event, member, "PARTICIPANT", team);
      if (description)
        db.prepare("INSERT INTO projects VALUES(?,?,?,?,?,?)").run(
          event,
          team,
          description,
          "https://example.org/projects/" + (i + 1),
          "",
          new Date().toISOString(),
        );
    });
    const halfHour = 1800000;
    const start = Math.ceil(Date.now() / halfHour) * halfHour;
    for (const mentor of mentors)
      for (const n of [-2, 2, 3, 4, 5]) {
        db.prepare("INSERT INTO slots(eventId,id,mentorId,startsAt,endsAt) VALUES(?,?,?,?,?)").run(
          event,
          id(),
          mentor,
          new Date(start + n * halfHour).toISOString(),
          new Date(start + (n + 1) * halfHour).toISOString(),
        );
      }
  });
}
