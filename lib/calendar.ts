import type { Person, Slot, View } from "../shared.ts";
import { normalizeHttpsLink } from "./links.ts";

// The server scopes mentor slots by mentor ID; display names are not identifiers.
export function isActiveBooking(me: Person, slot: Slot, now: number) {
  const end = Date.parse(slot.endsAt);
  return (
    slot.status === "BOOKED" &&
    !!slot.teamId &&
    end > now &&
    end > Date.parse(slot.startsAt) &&
    (me.role === "ADMIN" ||
      me.role === "MENTOR" ||
      (me.role === "PARTICIPANT" && me.teamId === slot.teamId))
  );
}

function escapeText(value: string) {
  return value
    .replace(/[\p{Cc}\u2028\u2029]+/gu, " ")
    .trim()
    .replace(/[\\;,]/g, "\\$&");
}

function utc(time: number) {
  return new Date(time).toISOString().replace(/[-:]|\.\d{3}/g, "");
}

const utf8 = new TextEncoder();

function fold(line: string) {
  let result = "";
  let bytes = 0;
  for (const char of line) {
    const size = utf8.encode(char).length;
    if (bytes + size > 75) {
      result += "\r\n ";
      bytes = 1; // The continuation space counts toward the next line's limit.
    }
    result += char;
    bytes += size;
  }
  return result;
}

export function mentoringCalendar(
  { me, slots }: Pick<View, "me" | "slots">,
  slotId: string,
  summary: string,
  now = Date.now(),
) {
  const slot = slots.find((s) => s.id === slotId);
  if (!slot || !isActiveBooking(me, slot, now) || !/^[A-Za-z0-9_-]{1,64}$/.test(slot.id)) return null;

  // Reject control characters and malformed prefixes before URL parsing can repair them.
  const room =
    /^https:\/\/[^/]/i.test(slot.roomUrl) && !/[\s\p{Cc}\\]/u.test(slot.roomUrl)
      ? normalizeHttpsLink(slot.roomUrl)
      : "";
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Hackathon Kit//Mentoring//EN",
    "BEGIN:VEVENT",
    "UID:hackathon-kit-mentoring-" + slot.id,
    "DTSTAMP:" + utc(now),
    "DTSTART:" + utc(Date.parse(slot.startsAt)),
    "DTEND:" + utc(Date.parse(slot.endsAt)),
    "SUMMARY:" + escapeText(summary),
    "CLASS:PRIVATE",
    ...(room ? ["LOCATION:" + escapeText(room)] : []),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
}
