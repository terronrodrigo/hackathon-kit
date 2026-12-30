import type { View } from "../shared.ts";

export const teamProgressFilters = ["all", "missingCheckpoint", "missingSubmission", "noBookings"] as const;
export type TeamProgressFilter = (typeof teamProgressFilters)[number];

export function getTeamProgress(
  { teams, slots }: Pick<View, "teams" | "slots">,
  filter: TeamProgressFilter = "all",
  query = "",
) {
  const booked = new Set<string>();
  for (const slot of slots) {
    if (slot.status === "BOOKED" && slot.teamId !== null) booked.add(slot.teamId);
  }

  const search = query.trim().toLowerCase();
  const counts = { all: 0, missingCheckpoint: 0, missingSubmission: 0, noBookings: 0 };
  const rows = [];
  for (const team of teams) {
    const hasCheckpoint = team.checkpoint.trim().length > 0;
    const hasBooking = booked.has(team.id);
    const matches = {
      all: true,
      missingCheckpoint: !hasCheckpoint,
      missingSubmission: !team.project,
      noBookings: !hasBooking,
    };
    for (const key of teamProgressFilters) {
      if (matches[key]) counts[key]++;
    }
    if (!matches[filter]) continue;
    if (
      search &&
      ![team.name, team.challenge, ...team.members].some((text) => text.toLowerCase().includes(search))
    ) continue;
    rows.push({ team, hasCheckpoint, hasBooking });
  }
  return { counts, rows };
}
