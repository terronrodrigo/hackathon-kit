export function isTeamRegistrationWindowOpen(value: unknown, now = new Date()) {
  const settings =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  if (settings.teamRegistrationDeadline === undefined) return true;
  if (typeof settings.teamRegistrationDeadline !== "string") return false;
  const deadline = Date.parse(settings.teamRegistrationDeadline);
  return Number.isFinite(deadline) && now.getTime() <= deadline;
}
