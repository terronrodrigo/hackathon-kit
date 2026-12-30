import { test } from "node:test";
import assert from "node:assert/strict";
import { calculateRanking } from "../lib/scoring.ts";
import { splitMentorBookingTimeline } from "../lib/mentor-booking-timeline.ts";
import { areTeamSubmissionsOpen, areSubmissionsOpen } from "../lib/submission-window.ts";
import { getJudgeProgress } from "../lib/judge-progress.ts";
import { normalizeHttpsLink } from "../lib/links.ts";

test("only complete ballots count; 40/35/25 weights and equal judge influence", () => {
  const vote = {
    teamId: "team",
    roleUsed: "JUDGE",
    status: "SUBMITTED",
    scores: { a: 5, b: 3, c: 1 },
  } as const;
  const [row] = calculateRanking({
    teams: [{ id: "team", name: "Team" }],
    evaluationCriteria: [
      { id: "a", name: "A", weight: 40 },
      { id: "b", name: "B", weight: 35 },
      { id: "c", name: "C", weight: 25 },
    ],
    evaluationSettings: { enabledRoles: ["JUDGE"], roleWeights: { JUDGE: 1 } },
    evaluations: [
      vote,
      { ...vote, scores: { a: 1, b: 3, c: 5 } },
      { ...vote, status: "DRAFT" },
      { ...vote, scores: { a: 5 } },
    ],
  });
  assert.equal(row.evaluationsCount, 2);
  assert.equal(row.finalScore, 3);
  assert.equal(
    getJudgeProgress({
      people: [{ id: "j", name: "Judge", roles: ["JUDGE"], status: "active" }],
      judgeEvaluationAssignments: [{ teamId: "team", evaluatorUserId: "j" }],
      evaluations: [vote, vote].map((v) => ({ ...v, evaluatorUserId: "j" })),
    })[0].completed,
    1,
  );
});
test("deadline is inclusive; invalid timestamps and implicit grace fail closed", () => {
  const deadline = new Date("2030-01-01T00:00:00Z");
  const settings = { submissionsDeadline: deadline.toISOString() };
  assert.equal(areSubmissionsOpen("RUNNING", settings, deadline), true);
  assert.equal(
    areTeamSubmissionsOpen("RUNNING", settings, { submitted: 0, total: 1 }, new Date(+deadline + 1)),
    false,
  );
  assert.equal(areSubmissionsOpen("RUNNING", { submissionsDeadline: "bad" }, deadline), false);
  assert.equal(normalizeHttpsLink("https://user@example.org/path"), "");
});
test("past appointments and unused availability are not new slots", () => {
  const slot = { startsAt: "2030-01-01T00:00:00Z", endsAt: "2030-01-01T00:30:00Z", status: "OPEN" };
  const result = splitMentorBookingTimeline(
    [slot, { ...slot, status: "BOOKED" }],
    Date.parse(slot.endsAt),
  );
  assert.deepEqual(
    [result.available.length, result.upcoming.length, result.completed.length, result.expired.length],
    [0, 0, 1, 1],
  );
});
