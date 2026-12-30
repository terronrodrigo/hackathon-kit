import { test } from "node:test";
import assert from "node:assert/strict";
import { isActiveBooking, mentoringCalendar } from "../lib/calendar.ts";
import type { Person, Slot } from "../shared.ts";

const participant: Person = {
  id: "person-1",
  role: "PARTICIPANT",
  name: "Private participant",
  teamId: "team-1",
};
const booking: Slot = {
  id: "slot-1",
  mentor: "Private mentor",
  status: "BOOKED",
  teamId: participant.teamId,
  startsAt: "2030-01-01T21:00:00-03:00",
  endsAt: "2030-01-01T21:30:00-03:00",
  roomUrl: "https://localhost/room?a=1,2;b=3",
};
const start = Date.parse(booking.startsAt);
const end = Date.parse(booking.endsAt);

function calendar(slot = booking, now = start, me = participant, summary = "Mentoring") {
  return mentoringCalendar({ me, slots: [slot] }, slot.id, summary, now);
}

test("only an active booking in the viewer's authorized slots can be downloaded", () => {
  const mentor: Person = { id: "person-2", role: "MENTOR", name: booking.mentor, teamId: null };
  const admin: Person = { ...mentor, role: "ADMIN" };
  for (const me of [participant, mentor, admin]) {
    assert.ok(calendar(booking, start - 1, me));
    assert.ok(calendar(booking, end - 1, me));
    assert.equal(calendar(booking, end, me), null);
    assert.equal(calendar(booking, end + 1, me), null);
    assert.equal(calendar({ ...booking, status: "OPEN" }, start - 1, me), null);
    assert.equal(calendar({ ...booking, teamId: null }, start, me), null);
    assert.equal(mentoringCalendar({ me, slots: [] }, booking.id, "Mentoring", start), null);
  }
  assert.equal(calendar(booking, start, { ...participant, teamId: "other" }), null);
  assert.equal(calendar(booking, start, { ...participant, teamId: null }), null);
  assert.equal(calendar(booking, start, { ...participant, role: "JUDGE" }), null);
  assert.equal(calendar({ ...booking, startsAt: "bad" }), null);
  assert.equal(calendar({ ...booking, endsAt: "bad" }), null);
  assert.equal(calendar({ ...booking, startsAt: booking.endsAt }), null);
  assert.equal(calendar({ ...booking, id: "bad@localhost\r\nBEGIN:VEVENT" }), null);
});

test("one private UTC event has a stable non-email UID and no invitation or attendee details", () => {
  const other = { ...booking, id: "slot-2", roomUrl: "https://localhost/other" };
  const view = { me: participant, slots: [other, booking] };
  const ics = mentoringCalendar(view, booking.id, "Mentoria", start - 1000);
  assert.ok(ics);
  assert.match(ics, /^BEGIN:VCALENDAR\r\nVERSION:2.0\r\n/);
  assert.match(ics, /END:VEVENT\r\nEND:VCALENDAR\r\n$/);
  assert.equal(ics.match(/BEGIN:VEVENT/g)?.length, 1);
  assert.match(ics, /DTSTAMP:20300101T235959Z\r\nDTSTART:20300102T000000Z\r\nDTEND:20300102T003000Z/);
  assert.match(ics, /SUMMARY:Mentoria\r\nCLASS:PRIVATE\r\n/);
  assert.ok(ics.includes("LOCATION:https://localhost/room?a=1\\,2\\;b=3\r\n"));
  assert.doesNotMatch(ics, /@|ATTENDEE|ORGANIZER|METHOD:|Private |team-1|person-1|other|slot-2/);
  const uid = ics.match(/^UID:.+$/m)?.[0];
  assert.ok(uid);
  assert.equal(calendar()?.match(/^UID:.+$/m)?.[0], uid);
  assert.notEqual(calendar(other)?.match(/^UID:.+$/m)?.[0], uid);
});

test("a pending, invalid or unsafe room never becomes a calendar link", () => {
  for (const roomUrl of [
    "",
    "http://localhost",
    "https:localhost",
    "https:///localhost",
    "https://[",
    "https://user@localhost",
    "javascript:alert(1)",
    "https://localhost/\r\nATTENDEE:injected",
    "https://localhost/path\u0000end",
    "https://local\thost",
  ]) {
    const ics = calendar({ ...booking, roomUrl });
    assert.ok(ics);
    assert.doesNotMatch(ics, /LOCATION:|URL:|localhost|ATTENDEE|javascript/);
  }
});

test("text cannot inject properties, and folds preserve code points within 75 UTF-8 octets", () => {
  const title = "a".repeat(67) + "Ação東京\u{1F4C5}".repeat(20);
  const summary = title + "\\,;\r\nBEGIN:VEVENT\u0000\u000b\u007f\u0085\u2028\u2029END";
  const ics = calendar(booking, start, participant, summary);
  assert.ok(ics);
  assert.ok(ics.includes("SUMMARY:" + "a".repeat(67) + "\r\n "));
  for (const line of ics.split("\r\n")) {
    assert.ok(Buffer.byteLength(line) <= 75);
    assert.doesNotMatch(line, /[\p{Cc}\p{Cs}\u2028\u2029]/u);
  }
  const lines = ics.replaceAll("\r\n ", "").split("\r\n");
  assert.ok(lines.includes("SUMMARY:" + title + "\\\\\\,\\; BEGIN:VEVENT END"));
  assert.equal(lines.filter((line) => line === "BEGIN:VEVENT").length, 1);
});

test("a click at the end of a slot is refused even if the action was visible", (t) => {
  assert.ok(isActiveBooking(participant, booking, end - 1));
  t.mock.method(Date, "now", () => end);
  const view = { me: participant, slots: [booking] };
  assert.equal(mentoringCalendar(view, booking.id, "Mentoring"), null);
});
