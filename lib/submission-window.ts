type SubmissionSettings = Record<string, unknown>;
const incompleteSubmissionGraceMs = 0;

function graceMs(settings: SubmissionSettings) {
  const minutes = settings.submissionsGraceMinutes;
  return typeof minutes === "number" && Number.isFinite(minutes) && minutes >= 0
    ? minutes * 60 * 1000
    : incompleteSubmissionGraceMs;
}

function asSettings(value: unknown): SubmissionSettings {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as SubmissionSettings)
    : {};
}

export function getSubmissionDeadline(value: unknown) {
  const raw = asSettings(value).submissionsDeadline;
  if (typeof raw !== "string" || !raw.trim()) return undefined;

  const deadline = new Date(raw);
  return Number.isNaN(deadline.getTime()) ? undefined : deadline;
}

export function areSubmissionsOpen(status: string, settings: unknown, now = new Date()) {
  const record = asSettings(settings);
  const enabled =
    typeof record.submissionsOpen === "boolean"
      ? record.submissionsOpen
      : status === "PUBLISHED" || status === "RUNNING";
  if (!enabled) return false;

  const deadline = getSubmissionDeadline(record);
  if (record.submissionsDeadline !== undefined && !deadline) return false;
  return !deadline || now.getTime() <= deadline.getTime() + graceMs(record);
}

export function areTeamSubmissionsOpen(
  status: string,
  settings: unknown,
  team: { submitted: number; total: number },
  now = new Date(),
) {
  const record = asSettings(settings);
  const enabled =
    typeof record.submissionsOpen === "boolean"
      ? record.submissionsOpen
      : status === "PUBLISHED" || status === "RUNNING";
  if (!enabled) return false;

  const deadline = getSubmissionDeadline(record);
  if (record.submissionsDeadline !== undefined && !deadline) return false;
  if (!deadline || now <= deadline) return true;

  const complete = team.total > 0 && team.submitted >= team.total;
  if (complete) return false;

  return now.getTime() <= deadline.getTime() + graceMs(record);
}
