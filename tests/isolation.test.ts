import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { createApp } from "../server/app.ts";
import { openDb, issue, addPerson, addEvent } from "../server/db.ts";
import type { Action, Session } from "../shared.ts";

const origin = "https://kit.example.org";

async function start(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), "kit-test-"));
  const dbPath = join(root, "fixture.sqlite");
  const db = openDb(dbPath);
  const tokens = ["Spring", "Winter"].map((name) =>
    issue(db, addPerson(db, addEvent(db, name), "Organizer", "ADMIN"), "invite"),
  );
  db.close();
  const app = createApp({ demo: false, dbPath, origin });
  t.after(async () => {
    await app.close();
    rmSync(root, { recursive: true, force: true });
  });
  app.server.listen(0, "127.0.0.1");
  await once(app.server, "listening");
  const address = app.server.address();
  assert.ok(address && typeof address !== "string");
  const url = "http://127.0.0.1:" + address.port;
  async function call(action?: Action, cookie = "", status = 200, from = origin) {
    const response = await fetch(url + (action ? "/api/action" : "/api/state"), {
      method: action ? "POST" : "GET",
      headers: { cookie, origin: from, "content-type": "application/json" },
      body: JSON.stringify(action),
    });
    assert.equal(response.status, status);
    assert.equal(response.headers.get("cache-control"), "no-store");
    const session = (await response.json()) as Session;
    const header = response.headers.get("set-cookie");
    if (header) {
      assert.match(header, /HttpOnly; SameSite=Strict; Path=\/; Max-Age=\d+; Secure/);
      assert.ok(!JSON.stringify(session).includes(header));
    }
    return { session, cookie: header?.split(";")[0] ?? "" };
  }
  return { call, tokens, dbPath, url };
}

test("single-use invite, no demo fallback, strict origin and server-side logout", async (t) => {
  const { call, tokens, url } = await start(t);
  const login = { action: "login", token: tokens[0] } as const;
  assert.deepEqual((await call()).session, { demo: false, profiles: [], data: null });
  await call({ action: "demo", id: "admin" }, "", 403);
  await call(login, "", 403, "https://other.example.org");
  const { cookie } = await call(login);
  assert.ok(cookie);
  await call(login, "", 401);
  await call({ action: "logout" }, cookie, 403, "");
  assert.equal((await call(undefined, cookie)).session.data?.event.name, "Spring");
  await call({ action: "logout" }, cookie);
  assert.equal((await call(undefined, cookie)).session.data, null);
  const response = await fetch(url + "/api/missing");
  assert.equal(response.status, 404);
  assert.match(response.headers.get("content-type") ?? "", /application\/json/);
});

test("separate event scopes and shared team state survive reopening", async (t) => {
  const { call, tokens, dbPath } = await start(t);
  const a = (await call({ action: "login", token: tokens[0] })).cookie;
  const b = (await call({ action: "login", token: tokens[1] })).cookie;
  const created = await call({ action: "team", name: "Workshop", challenge: "Open track" }, a);
  const teamId = created.session.data!.teams[0].id;
  const invite = { action: "invite", role: "PARTICIPANT", name: "A", teamId } as const;
  await call(invite, b, 400);
  assert.deepEqual((await call(undefined, b)).session.data?.teams, []);
  async function join(name: string) {
    const token = (await call({ ...invite, name }, a)).session.invite!;
    assert.ok(token);
    return (await call({ action: "login", token })).cookie;
  }
  const p = await join("First");
  const q = await join("Second");
  await call({ action: "invite", role: "ADMIN", name: "Denied" }, p, 403);
  await call({ action: "checkpoint", checkpoint: "Tested a prototype" }, p);
  assert.equal((await call(undefined, q)).session.data!.teams[0].checkpoint, "Tested a prototype");
  const db = openDb(dbPath);
  assert.equal(db.prepare("SELECT count(*) AS n FROM teams").get()!.n, 1);
  assert.equal(db.prepare("SELECT count(*) AS n FROM access WHERE hash=?").get(tokens[0])!.n, 0);
  db.close();
});

test("reissue is event and participant scoped, preserves work and revokes only the target", async (t) => {
  const { call, tokens } = await start(t);
  const admin = (await call({ action: "login", token: tokens[0] })).cookie;
  const otherAdmin = (await call({ action: "login", token: tokens[1] })).cookie;
  const create = await call({ action: "team", name: "Example", challenge: "Open track" }, admin);
  const teamId = create.session.data!.teams[0].id;
  const invite = { action: "invite", role: "PARTICIPANT", teamId, name: "Sky" } as const;
  async function join() {
    const token = (await call(invite, admin)).session.invite!;
    return call({ action: "login", token });
  }
  const first = await join();
  const teammate = await join();
  const personId = first.session.data!.me.id;
  const reissue = { action: "reinvite", personId, teamId } as const;
  await call({ action: "submit", description: "Draft", solutionUrl: "https://example.org", repositoryUrl: "" }, first.cookie);
  await call(reissue, "", 401);
  await call(reissue, teammate.cookie, 403);
  await call(reissue, otherAdmin, 404);
  await call({ ...reissue, teamId: "wrong" }, admin, 404);
  await call({ ...reissue, personId: create.session.data!.me.id }, admin, 404);
  assert.equal((await call(undefined, first.cookie)).session.data?.me.id, personId);
  const one = (await call(reissue, admin)).session.invite!;
  assert.ok(one);
  assert.equal((await call(undefined, first.cookie)).session.data, null);
  const two = (await call(reissue, admin)).session.invite!;
  assert.ok(two && two !== one);
  await call({ action: "login", token: one }, "", 401);
  const back = await call({ action: "login", token: two });
  await call({ action: "login", token: two }, "", 401);
  assert.equal(back.session.data!.me.id, personId);
  assert.equal(back.session.data!.teams[0].project?.description, "Draft");
  assert.equal((await call(undefined, teammate.cookie)).session.data!.me.id, teammate.session.data!.me.id);
  const updated = (await call(undefined, admin)).session;
  assert.equal(updated.invite, undefined);
  assert.equal(updated.data!.people.length, 3);
});

test("demo cannot open persistent storage or non-local origins", () => {
  assert.throws(() => createApp({ demo: true, dbPath: ":memory:", origin }));
  assert.throws(() =>
    createApp({ demo: true, dbPath: "invalid.sqlite", origin: "http://localhost:3000" }),
  );
  assert.throws(() => createApp({ demo: false, dbPath: ":memory:", origin: "http://kit.example.org" }));
});
