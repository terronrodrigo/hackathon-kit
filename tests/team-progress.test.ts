import { test } from "node:test";
import assert from "node:assert/strict";
import type { Slot, Team } from "../shared.ts";
import { getTeamProgress } from "../lib/team-progress.ts";

const base: Team = {
  id: "a",
  name: "Alpha",
  members: ["Joana"],
  challenge: "Energy",
  checkpoint: "Prototype ready",
  project: null,
  locked: false,
};
const project = {
  description: "Prototype",
  solutionUrl: "",
  repositoryUrl: "",
  submittedAt: "2025-01-02T00:00:00Z",
};
const teams: Team[] = [
  base,
  { ...base, id: "b", name: "Beta", members: [], checkpoint: "  ", project },
  { ...base, id: "c", name: "Gamma", members: [], challenge: "Food", checkpoint: "" },
];
const slot: Slot = {
  id: "1",
  mentor: "Alex",
  startsAt: "2025-01-01T00:00:00Z",
  endsAt: "2025-01-01T00:30:00Z",
  status: "BOOKED",
  teamId: "a",
  roomUrl: "",
};
const slots: Slot[] = [
  slot,
  { ...slot, id: "2", startsAt: "2025-01-01T01:00:00Z", endsAt: "2025-01-01T01:30:00Z" },
  { ...slot, id: "3", status: "OPEN", teamId: "c" },
  { ...slot, id: "4", teamId: null },
  { ...slot, id: "5", teamId: "unlisted" },
];
const data = { teams, slots };
const counts = { all: 3, missingCheckpoint: 2, missingSubmission: 2, noBookings: 2 };

test("counts teams once per category and uses booked slots regardless of date", () => {
  const progress = getTeamProgress(data);
  assert.deepEqual(progress.counts, counts);
  assert.deepEqual(progress.rows.map((row) => row.hasBooking), [true, false, false]);
  assert.deepEqual(progress.rows.map((row) => row.hasCheckpoint), [true, false, false]);
  assert.deepEqual(getTeamProgress(data, "noBookings").rows.map(({ team }) => team.id), ["b", "c"]);
});

test("search narrows the selected teams without changing any overview count", () => {
  const cases = [
    ["all", "  BeTa ", ["b"]],
    ["missingCheckpoint", "energy", ["b"]],
    ["missingSubmission", "joANA", ["a"]],
    ["noBookings", "Alpha", []],
    ["missingSubmission", "", ["a", "c"]],
  ] as const;
  for (const [filter, query, expected] of cases) {
    const progress = getTeamProgress(data, filter, query);
    assert.deepEqual(progress.counts, counts);
    assert.deepEqual(progress.rows.map(({ team }) => team.id), expected);
  }
});

test("empty rosters and filters with no matches return no rows", () => {
  assert.deepEqual(getTeamProgress({ teams: [], slots }), {
    counts: { all: 0, missingCheckpoint: 0, missingSubmission: 0, noBookings: 0 },
    rows: [],
  });
  assert.deepEqual(getTeamProgress({ teams: [base], slots }, "noBookings"), {
    counts: { all: 1, missingCheckpoint: 0, missingSubmission: 1, noBookings: 0 },
    rows: [],
  });
});
