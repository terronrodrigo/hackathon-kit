type TimedSlot = { startsAt: string; endsAt: string; status: string };

export function splitMentorBookingTimeline<T extends TimedSlot>(slots: ReadonlyArray<T>, now: number) {
  const available: T[] = [];
  const upcoming: T[] = [];
  const completed: T[] = [];
  const expired: T[] = [];
  for (const slot of slots) {
    const start = Date.parse(slot.startsAt);
    const end = Date.parse(slot.endsAt);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;
    if (slot.status === "OPEN") (start > now ? available : expired).push(slot);
    if (slot.status === "BOOKED") (end > now ? upcoming : completed).push(slot);
  }
  return { available, upcoming, completed: completed.reverse(), expired: expired.reverse() };
}
