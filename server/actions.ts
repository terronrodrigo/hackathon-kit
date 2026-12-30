import type { Action, Role, View } from "../shared.ts";
import { addPerson, eventInfo, id, issue, replaceInvitation, type Actor, type Db } from "./db.ts";
import { normalizeHttpsLink } from "../lib/links.ts";
import { areSubmissionsOpen } from "../lib/submission-window.ts";
import { isTeamRegistrationWindowOpen } from "../lib/team-registration-window.ts";

export class RequestError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
export function check(value: unknown, message: string, status = 400): asserts value {
  if (!value) throw new RequestError(status, message);
}
function text(input: unknown, max: number, required = true) {
  check(
    typeof input === "string" && (!required || input.trim()) && input.trim().length <= max,
    "Invalid field or length.",
  );
  return input.trim();
}
function date(input: unknown) {
  const raw = text(input, 40);
  const d = new Date(raw);
  check(Number.isFinite(d.getTime()) && /Z$/.test(raw), "Provide a valid UTC date.");
  return d;
}
function https(value: unknown) {
  const url = normalizeHttpsLink(text(value, 2048));
  check(url, "Use a valid HTTPS URL without credentials.");
  return url;
}
export function isOpen(event: View["event"]) {
  return areSubmissionsOpen("RUNNING", {
    submissionsOpen: event.open,
    submissionsDeadline: event.deadline,
  });
}

// All reads and writes in this function run inside the request's BEGIN IMMEDIATE.
export function applyAction(db: Db, me: Actor, a: Action, demo: boolean) {
  const eventId = me.eventId;
  const event = eventInfo(db, eventId);
  function allow(...roles: Role[]) {
    check(roles.includes(me.role), "Not permitted.", 403);
  }
  function teamExists(teamId: string) {
    return db.prepare("SELECT 1 FROM teams WHERE eventId=? AND id=?").get(eventId, teamId);
  }
  switch (a.action) {
    case "settings": {
      allow("ADMIN");
      const deadline = date(a.deadline).toISOString();
      check(typeof a.open === "boolean", "Choose whether to accept submissions.");
      db.prepare("UPDATE events SET open=?,deadline=? WHERE id=?").run(+a.open, deadline, eventId);
      break;
    }
    case "team": {
      allow("ADMIN");
      check(
        isTeamRegistrationWindowOpen({ teamRegistrationDeadline: event.deadline }),
        "Registration closed.",
        409,
      );
      const name = text(a.name, 80);
      check(
        name.length >= 2 && event.challenges.includes(a.challenge),
        "Invalid team name or challenge.",
      );
      db.prepare("INSERT INTO teams(eventId,id,name,challenge) VALUES(?,?,?,?)").run(
        eventId,
        id(),
        name,
        a.challenge,
      );
      break;
    }
    case "invite": {
      allow("ADMIN");
      check(!demo, "Invitations are disabled in the demo.", 403);
      check(["ADMIN", "JUDGE", "MENTOR", "PARTICIPANT"].includes(a.role), "Invalid role.");
      const teamId = a.role === "PARTICIPANT" ? text(a.teamId, 64) : null;
      if (teamId) check(teamExists(teamId), "Unknown team.");
      return issue(db, addPerson(db, eventId, text(a.name, 80), a.role, teamId), "invite");
    }
    case "reinvite": {
      allow("ADMIN");
      check(!demo, "Invitations are disabled in the demo.", 403);
      const personId = text(a.personId, 64);
      const member = db
        .prepare("SELECT 1 FROM people WHERE eventId=? AND id=? AND teamId=? AND role='PARTICIPANT'")
        .get(eventId, personId, text(a.teamId, 64));
      check(member, "Participant not found in this team.", 404);
      return replaceInvitation(db, personId);
    }
    case "submit":
    case "checkpoint": {
      allow("PARTICIPANT");
      check(isOpen(event), "Submissions are closed.", 409);
      if (a.action === "checkpoint") {
        db.prepare("UPDATE teams SET checkpoint=? WHERE eventId=? AND id=?").run(
          text(a.checkpoint, 2000),
          eventId,
          me.teamId,
        );
        break;
      }
      const repo = a.repositoryUrl === undefined || a.repositoryUrl === "" ? "" : https(a.repositoryUrl);
      check(
        !db.prepare("SELECT 1 FROM votes WHERE eventId=? AND teamId=?").get(eventId, me.teamId),
        "This project is locked because judging has started.",
        409,
      );
      db.prepare(
        `INSERT INTO projects VALUES(?,?,?,?,?,?)
        ON CONFLICT(eventId,teamId) DO UPDATE SET description=excluded.description,
        solutionUrl=excluded.solutionUrl,repositoryUrl=excluded.repositoryUrl,submittedAt=excluded.submittedAt`,
      ).run(
        eventId,
        me.teamId,
        text(a.description, 2000),
        https(a.solutionUrl),
        repo,
        new Date().toISOString(),
      );
      break;
    }
    case "slot": {
      allow("MENTOR");
      const start = date(a.startsAt).getTime();
      check(
        start > Date.now() && start <= Date.now() + 90 * 86400000 && start % 1800000 === 0,
        "Choose a future half-hour boundary within 90 days.",
      );
      db.prepare("INSERT INTO slots(eventId,id,mentorId,startsAt,endsAt) VALUES(?,?,?,?,?)").run(
        eventId,
        id(),
        me.id,
        new Date(start).toISOString(),
        new Date(start + 1800000).toISOString(),
      );
      break;
    }
    case "book":
    case "room":
    case "cancel": {
      const slotId = text(a.id, 64);
      const slot = db.prepare("SELECT * FROM slots WHERE eventId=? AND id=?").get(eventId, slotId);
      check(slot, "Unknown slot.", 404);
      if (a.action === "room") {
        allow("MENTOR");
        check(slot.mentorId === me.id && slot.teamId, "Not your booking.", 403);
        check(Date.parse(String(slot.endsAt)) > Date.now(), "Meeting has ended.", 409);
        db.prepare("UPDATE slots SET roomUrl=? WHERE eventId=? AND id=?").run(
          https(a.roomUrl),
          eventId,
          slotId,
        );
        break;
      }
      check(Date.parse(String(slot.startsAt)) > Date.now(), "Slot has started.", 409);
      if (a.action === "book") {
        allow("PARTICIPANT");
        check(slot.teamId === null, "Slot already booked.", 409);
        db.prepare("UPDATE slots SET teamId=? WHERE eventId=? AND id=? AND teamId IS NULL").run(
          me.teamId,
          eventId,
          slotId,
        );
      } else {
        check(
          slot.teamId && (me.role === "ADMIN" || me.id === slot.mentorId || slot.teamId === me.teamId),
          "Not your booking.",
          403,
        );
        db.prepare("UPDATE slots SET teamId=NULL,roomUrl='' WHERE eventId=? AND id=?").run(
          eventId,
          slotId,
        );
      }
      break;
    }
    case "vote": {
      allow("JUDGE");
      const teamId = text(a.teamId, 64);
      check(
        db.prepare("SELECT 1 FROM projects WHERE eventId=? AND teamId=?").get(eventId, teamId),
        "Project not submitted.",
        409,
      );
      const scores = a.scores;
      check(
        scores &&
          typeof scores === "object" &&
          !Array.isArray(scores) &&
          Object.keys(scores).length === event.criteria.length &&
          event.criteria.every(
            (c) =>
              Object.hasOwn(scores, c.id) &&
              Number.isInteger(scores[c.id]) &&
              scores[c.id] >= 1 &&
              scores[c.id] <= 5,
          ),
        "Rate every criterion from 1 to 5.",
      );
      db.prepare(
        `INSERT INTO votes VALUES (?,?,?,?,?)
        ON CONFLICT(eventId,teamId,judgeId) DO UPDATE SET scores=excluded.scores,feedback=excluded.feedback`,
      ).run(eventId, teamId, me.id, JSON.stringify(scores), text(a.feedback ?? "", 2000, false));
      break;
    }
    default:
      throw new RequestError(400, "Unknown action.");
  }
}
