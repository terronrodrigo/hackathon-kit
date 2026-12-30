import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { test, type TestContext } from "node:test";
import { createApp } from "../server/app.ts";
import type { Action, Role, Session, View } from "../shared.ts";

const origin = "http://localhost:3000";
const day = 86_400_000;

function client(base: string) {
  let cookie = "";

  async function request(action?: Action) {
    const headers = new Headers();
    if (cookie) headers.set("Cookie", cookie);
    if (action) {
      headers.set("Origin", origin);
      headers.set("Content-Type", "application/json");
    }
    const response = await fetch(base + (action ? "/api/action" : "/api/state"), {
      method: action ? "POST" : "GET",
      headers,
      body: JSON.stringify(action),
    });
    const setCookie = response.headers.get("set-cookie");
    if (setCookie) cookie = setCookie.split(";", 1)[0];

    const body: unknown = await response.json();
    assert.ok(body && typeof body === "object");
    if (!response.ok) {
      assert.ok(response.status >= 400 && response.status < 500, `Unexpected HTTP ${response.status}`);
      assert.ok("error" in body && typeof body.error === "string" && body.error.trim());
      return { ok: false as const, error: body.error };
    }
    const session = body as Session;
    assert.equal(session.demo, true);
    assert.ok("data" in session);
    if (session.data && session.data.me.role !== "ADMIN") {
      assert.deepEqual(session.data.ranking, [], "Rankings are admin-only");
    }
    return { ok: true as const, session };
  }

  async function session(action?: Action) {
    const result = await request(action);
    if (!result.ok) assert.fail(`${action?.action ?? "state"}: ${result.error}`);
    return result.session;
  }

  async function view(action?: Action): Promise<View> {
    const { data } = await session(action);
    assert.ok(data, "Expected an authenticated view");
    return data;
  }

  async function reject(action: Action) {
    assert.equal((await request(action)).ok, false, `Expected rejection of ${action.action}`);
  }

  return { request, session, view, reject };
}

async function setup(t: TestContext) {
  const app = await createApp({ demo: true, dbPath: ":memory:", origin });
  t.after(() => app.close());
  app.server.listen(0, "127.0.0.1");
  await once(app.server, "listening");
  const address = app.server.address();
  assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}`;
  const { profiles, data } = await client(base).session();
  assert.equal(data, null);

  return async function login(role: Role, excludeTeam?: string) {
    const profile = profiles.find((p) => p.role === role && p.teamId !== excludeTeam);
    assert.ok(profile, `Missing demo profile for ${role}`);
    const user = client(base);
    const { me } = await user.view({ action: "demo", id: profile.id });
    assert.equal(me.id, profile.id);
    assert.equal(me.role, role);
    assert.equal(me.teamId, profile.teamId);
    return { ...user, me };
  };
}

function byId<T extends { id: string }>(items: T[], id: string) {
  const item = items.find((item) => item.id === id);
  assert.ok(item, `Missing item ${id}`);
  return item;
}

function submission(): Extract<Action, { action: "submit" }> {
  const id = randomUUID();
  return {
    action: "submit",
    description: `Project ${id}`,
    solutionUrl: `https://example.test/solution/${id}`,
    repositoryUrl: `https://example.test/repo/${id}`,
  };
}

test("team creation, checkpoint, submission and revised judging reach the admin dashboard", async (t) => {
  const login = await setup(t);
  const admin = await login("ADMIN");
  const participant = await login("PARTICIPANT");
  const judge = await login("JUDGE");
  const { teamId } = participant.me;
  assert.ok(teamId);
  const { event, teams } = await admin.view();
  assert.equal(event.open, true);
  assert.ok(Date.parse(event.deadline) > Date.now());
  assert.ok(event.criteria.length && event.challenges.length);

  const name = `Team ${randomUUID().slice(0, 8)}`;
  const create = { action: "team", name, challenge: event.challenges[0] } satisfies Action;
  await participant.reject(create);
  const updated = await admin.view(create);
  assert.equal(updated.teams.length, teams.length + 1);
  const newTeam = updated.teams.find((team) => team.name === name);
  assert.ok(newTeam);
  assert.equal(newTeam.challenge, create.challenge);
  assert.equal(newTeam.project, null);

  const scores = Object.fromEntries(event.criteria.map((c) => [c.id, 1]));
  const vote = { action: "vote", teamId, scores, feedback: randomUUID() } satisfies Action;
  await judge.reject({ ...vote, teamId: newTeam.id });
  const checkpoint = randomUUID();
  await participant.view({ action: "checkpoint", checkpoint });
  const project = submission();
  await participant.view(project);
  const submitted = byId((await admin.view()).teams, teamId);
  assert.equal(submitted.checkpoint, checkpoint);
  assert.ok(submitted.project);
  assert.equal(submitted.project.description, project.description);
  assert.equal(submitted.project.solutionUrl, project.solutionUrl);
  assert.equal(submitted.project.repositoryUrl, project.repositoryUrl);
  assert.ok(Number.isFinite(Date.parse(submitted.project.submittedAt)));
  assert.equal(byId((await judge.view()).teams, teamId).project?.solutionUrl, project.solutionUrl);

  await participant.reject(vote);
  const criterion = event.criteria[0].id;
  for (const score of [0, 6]) {
    await judge.reject({ ...vote, scores: { ...scores, [criterion]: score } });
  }
  const incomplete = { ...scores };
  delete incomplete[criterion];
  await judge.reject({ ...vote, scores: incomplete });

  await judge.view(vote);
  const first = await admin.view();
  const initialRank = first.ranking.find((row) => row.teamId === teamId);
  assert.ok(initialRank && initialRank.evaluationsCount > 0);
  assert.ok(first.progress.some((row) => row.completed > 0 && row.completed <= row.total));

  const revised = Object.fromEntries(event.criteria.map((c) => [c.id, 5]));
  const feedback = randomUUID();
  await judge.view({ ...vote, scores: revised, feedback });
  const votes = (await judge.view()).votes.filter((v) => v.teamId === teamId);
  assert.equal(votes.length, 1);
  assert.deepEqual(votes[0].scores, revised);
  assert.equal(votes[0].feedback, feedback);
  const final = await admin.view();
  const rank = final.ranking.find((row) => row.teamId === teamId);
  assert.ok(rank);
  assert.equal(rank.evaluationsCount, initialRank.evaluationsCount);
  assert.equal(byId((await participant.view()).teams, teamId).locked, true);
  await participant.reject(submission());
  assert.ok(rank.finalScore > initialRank.finalScore);
  assert.deepEqual(final.progress, first.progress);
  await participant.view();
  await login("MENTOR");
});

test("invalid descriptions and non-HTTPS links cannot overwrite a valid submission", async (t) => {
  const login = await setup(t);
  const participant = await login("PARTICIPANT");
  const { teamId } = participant.me;
  assert.ok(teamId);
  const valid = { ...submission(), description: "x".repeat(2000), repositoryUrl: "" };
  const saved = byId((await participant.view(valid)).teams, teamId).project;
  assert.equal(saved?.description, valid.description);
  assert.equal(saved?.repositoryUrl, "");
  for (const description of ["", "x".repeat(2001)]) {
    await participant.reject({ ...valid, description });
  }
  for (const url of ["not a URL", valid.solutionUrl.replace("https:", "http:")]) {
    await participant.reject({ ...valid, solutionUrl: url });
    await participant.reject({ ...valid, repositoryUrl: url });
  }
  assert.deepEqual(byId((await participant.view()).teams, teamId).project, saved);
});

test("closing submissions and passing the deadline independently block submission", async (t) => {
  const login = await setup(t);
  const admin = await login("ADMIN");
  const participant = await login("PARTICIPANT");
  const submit = submission();
  const deadline = new Date(Date.now() + day).toISOString();
  const settings = { action: "settings", deadline, open: false } satisfies Action;
  await participant.reject(settings);
  await admin.view(settings);
  assert.equal((await participant.view()).event.open, false);
  await participant.reject(submit);
  const past = new Date(Date.now() - day).toISOString();
  await admin.view({ ...settings, open: true, deadline: past });
  const { event } = await participant.view();
  assert.equal(event.open, true);
  assert.equal(Date.parse(event.deadline), Date.parse(past));
  await participant.reject(submit);
  await admin.view({ ...settings, open: true });
  await participant.view(submit);
});

test("only one concurrent booking wins; only its team can release the slot", async (t) => {
  const login = await setup(t);
  const mentor = await login("MENTOR");
  const first = await login("PARTICIPANT");
  assert.ok(first.me.teamId);
  const second = await login("PARTICIPANT", first.me.teamId);
  assert.ok(second.me.teamId);

  // Stay beyond the demo slots and align to a UTC half hour.
  const start = new Date(Date.now() + 7 * day);
  start.setUTCMinutes(30, 0, 0);
  const startsAt = start.toISOString();
  await first.reject({ action: "slot", startsAt });
  for (const offset of [-8 * day, 60_000, 84 * day]) {
    await mentor.reject({ action: "slot", startsAt: new Date(start.getTime() + offset).toISOString() });
  }
  const created = await mentor.view({ action: "slot", startsAt });
  const slot = created.slots.find((s) => Date.parse(s.startsAt) === start.getTime());
  assert.ok(slot);
  assert.equal(slot.status, "OPEN");
  assert.equal(Date.parse(slot.endsAt) - start.getTime(), 30 * 60_000);
  const id = slot.id;
  const room = {
    action: "room",
    id,
    roomUrl: `https://example.test/room/${randomUUID()}`,
  } satisfies Action;
  await first.reject(room);
  await mentor.reject(room);

  const book = { action: "book", id } satisfies Action;
  const [a, b] = await Promise.all([first.request(book), second.request(book)]);
  assert.notEqual(a.ok, b.ok, "Exactly one team must succeed");
  const [winner, loser] = a.ok ? [first, second] : [second, first];
  await mentor.view(room);
  assert.equal(byId((await winner.view()).slots, id).roomUrl, room.roomUrl);
  assert.equal(
    (await loser.view()).slots.some((slot) => slot.id === id),
    false,
  );
  const booked = byId((await mentor.view()).slots, id);
  assert.equal(booked.status, "BOOKED");
  assert.equal(booked.teamId, winner.me.teamId);
  await loser.reject({ action: "cancel", id });
  assert.equal(byId((await winner.view()).slots, id).teamId, winner.me.teamId);
  await winner.view({ action: "cancel", id });
  const released = byId((await mentor.view()).slots, id);
  assert.equal(released.status, "OPEN");
  assert.equal(released.teamId, null);
  assert.equal(released.roomUrl, "");
  await loser.view(book);
  assert.equal(byId((await mentor.view()).slots, id).teamId, loser.me.teamId);
});

test("logout returns to anonymous state without ending another client's session", async (t) => {
  const login = await setup(t);
  const participant = await login("PARTICIPANT");
  const admin = await login("ADMIN");
  assert.equal((await participant.view()).me.id, participant.me.id);
  assert.equal((await participant.session({ action: "logout" })).data, null);
  const anonymous = await participant.session();
  assert.equal(anonymous.data, null);
  assert.ok(anonymous.profiles.some((p) => p.id === participant.me.id));
  await participant.reject(submission());
  assert.equal((await admin.view()).me.id, admin.me.id);
});
