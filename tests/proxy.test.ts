import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempDisposableSync } from "node:fs";
import { createServer, request, type Server } from "node:http";
import { join } from "node:path";
import { test } from "node:test";
import { createApp } from "../server/app.ts";
import { addEvent, addPerson, issue, openDb } from "../server/db.ts";
import type { Action } from "../shared.ts";

const origin = "https://kit.example.test";
const host = "127.0.0.1";

async function listen(server: Server) {
  server.listen(0, host);
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  return address.port;
}

function proxyTo(port: number) {
  return createServer((req, res) => {
    // Model TLS termination: rewrite Host for the HTTP upstream, preserve the browser's Origin.
    const headers = {
      ...req.headers,
      host: `${host}:${port}`,
      "x-forwarded-host": new URL(origin).host,
      "x-forwarded-proto": "https",
    };
    const upstream = request({ host, port, method: req.method, path: req.url, headers }, (reply) => {
      res.writeHead(reply.statusCode!, reply.headers);
      reply.pipe(res);
    });
    upstream.on("error", (error) => res.destroy(error));
    req.pipe(upstream);
  });
}

function invitation(dbPath: string) {
  using db = openDb(dbPath);
  const admin = addPerson(db, addEvent(db, "Proxy trial"), "Organizer", "ADMIN");
  return issue(db, admin, "invite");
}

function sessionCookie(header: string, maxAge: number) {
  const [cookie, ...flags] = header.split(/;\s*/);
  for (const flag of ["Secure", "HttpOnly", "SameSite=Strict", "Path=/", `Max-Age=${maxAge}`]) {
    assert.ok(flags.includes(flag), `Missing cookie flag: ${flag}`);
  }
  assert.doesNotMatch(header, /;\s*Domain=/i);
  return cookie;
}

test("root API behind an HTTP proxy honors the configured HTTPS origin and revokes sessions", async () => {
  using fixture = mkdtempDisposableSync(join(import.meta.dirname, ".kit-proxy-"));
  const dbPath = join(fixture.path, "fixture.sqlite");
  const token = invitation(dbPath);
  const app = createApp({ demo: false, dbPath, origin });
  try {
    await using proxy = proxyTo(await listen(app.server));
    const base = `http://${host}:${await listen(proxy)}`;

    async function call(action?: Action, cookie = "", status = 200, from = origin) {
      const path = action ? "/api/action" : "/api/state";
      const response = await fetch(base + path, {
        method: action ? "POST" : "GET",
        redirect: "error",
        headers: {
          ...(cookie && { cookie }),
          ...(action && { origin: from, "content-type": "application/json" }),
        },
        body: JSON.stringify(action),
      });
      assert.equal(response.status, status, action?.action ?? path);
      assert.match(response.headers.get("content-type") ?? "", /^application\/json(?:;|$)/i);
      assert.equal(response.headers.get("cache-control"), "no-store");
      const body: unknown = await response.json();
      return { body, header: response.headers.get("set-cookie") ?? "" };
    }

    const anonymous = { demo: false, profiles: [], data: null };
    assert.deepEqual((await call()).body, anonymous);
    const login = await call({ action: "login", token });
    assert.partialDeepStrictEqual(login.body, { data: { me: { role: "ADMIN" } } });
    const cookie = sessionCookie(login.header, 12 * 3600);
    assert.match(cookie, /^__Host-kit_session=.+$/);

    const team = { action: "team", name: "Workshop", challenge: "Open track" } satisfies Action;
    await call(team, cookie, 403, "https://other.example.test");
    assert.deepEqual((await call(undefined, cookie)).body, login.body, "Rejected action changed state");
    await call(team, cookie);
    assert.partialDeepStrictEqual((await call(undefined, cookie)).body, {
      data: { teams: [{ name: team.name }] },
    });

    const logout = await call({ action: "logout" }, cookie);
    assert.deepEqual(logout.body, anonymous);
    assert.equal(sessionCookie(logout.header, 0), "__Host-kit_session=");
    // Replay the original cookie to distinguish revocation from client-side deletion.
    assert.deepEqual((await call(undefined, cookie)).body, anonymous);
  } finally {
    await app.close();
  }
});
