import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import type { Action, Session } from "../shared.ts";
import { openDb, actor, consumeInvite, issue, revoke, transaction, type Db } from "./db.ts";
import { applyAction, check, RequestError } from "./actions.ts";
import { profiles, view } from "./view.ts";
import { seedDemo } from "./demo.ts";

type Options = { demo: boolean; dbPath: string; origin: string };
function json(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}
async function parse(req: IncomingMessage) {
  check(req.headers["content-type"]?.split(";")[0].trim() === "application/json", "JSON required.", 415);
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    check(size <= 32768, "Request too large.", 413);
    chunks.push(chunk);
  }
  let action;
  try {
    action = JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    throw new RequestError(400, "Malformed JSON.");
  }
  check(typeof action?.action === "string", "Missing action.");
  return action as Action;
}

function current(db: Db, demo: boolean, token: string): Session {
  const me = actor(db, token);
  const eventId = demo ? String(db.prepare("SELECT id FROM events").get()!.id) : "";
  return { demo, profiles: demo ? profiles(db, eventId) : [], data: me ? view(db, me) : null };
}
function change(db: Db, demo: boolean, token: string, a: Action) {
  let next: string | undefined;
  let invite: string | undefined;
  if (a.action === "logout") {
    revoke(db, token);
    next = "";
  } else if (a.action === "demo" || a.action === "login") {
    let person;
    if (a.action === "demo") {
      check(demo && typeof a.id === "string", "Demo disabled.", 403);
      person = db.prepare("SELECT id FROM people WHERE id=?").get(a.id)?.id;
    } else {
      check(!demo && typeof a.token === "string", "Invalid invitation.", 401);
      person = consumeInvite(db, a.token.trim());
    }
    check(typeof person === "string", "Invalid or expired invitation.", 401);
    revoke(db, token);
    next = issue(db, person, "session");
  } else {
    const me = actor(db, token);
    check(me, "Sign in again.", 401);
    invite = applyAction(db, me, a, demo);
  }
  return { next, session: { ...current(db, demo, next ?? token), invite } };
}

export function createApp({ demo, dbPath, origin }: Options) {
  const url = new URL(origin);
  const secure = url.protocol === "https:";
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.origin !== origin || !(secure || (local && url.protocol === "http:")))
    throw Error("Invalid KIT_ORIGIN. Use HTTPS or local HTTP.");
  if (demo && (!local || dbPath !== ":memory:"))
    throw Error("Demo requires localhost and in-memory data.");
  const db = openDb(dbPath);
  if (demo) seedDemo(db);
  const cookieName = (secure ? "__Host-" : "") + "kit_" + (demo ? "demo" : "session");
  // Count only failed invitation attempts, never successful joins or ordinary requests.
  const misses = new Map<string, number>();
  let reset = 0;
  const server = createServer({ requestTimeout: 15000, headersTimeout: 10000 }, async (req, res) => {
    const peer = req.socket.remoteAddress ?? "unknown";
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; img-src 'self' data:; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'",
    );
    try {
      const path = req.url?.split("?")[0] ?? "";
      const token =
        (req.headers.cookie ?? "")
          .split(";")
          .map((v) => v.trim())
          .find((v) => v.startsWith(cookieName + "="))
          ?.slice(cookieName.length + 1) ?? "";
      if (req.method === "GET" && path === "/healthz") {
        db.prepare("SELECT 1").get();
        return json(res, 200, { ok: true });
      }
      if (req.method === "GET" && path === "/api/state") return json(res, 200, current(db, demo, token));
      if (req.method === "POST" && path === "/api/action") {
        check(req.headers.origin === origin, "Unexpected origin.", 403);
        const action = await parse(req);
        if (action.action === "login") {
          if (Date.now() >= reset) {
            misses.clear();
            reset = Date.now() + 60000;
          }
          check((misses.get(peer) ?? 0) < 120, "Try again shortly.", 429);
        }
        const { next, session } = transaction(db, () => change(db, demo, token, action));
        if (next !== undefined)
          res.setHeader(
            "Set-Cookie",
            cookieName +
              "=" +
              next +
              "; HttpOnly; SameSite=Strict; Path=/; Max-Age=" +
              (next ? 43200 : 0) +
              (secure ? "; Secure" : ""),
          );
        return json(res, 200, session);
      }
      if (
        req.method === "GET" &&
        (path === "/" || path === "/NOTICE.txt" || path === "/LICENSE.txt" ||
          path === "/source.zip" || /^\/assets\/[\w.-]+\.(css|js|svg)$/.test(path))
      ) {
        const file = new URL("../dist" + (path === "/" ? "/index.html" : path), import.meta.url);
        if (existsSync(file)) {
          const mime: Record<string, string> = {
            css: "text/css",
            js: "text/javascript",
            svg: "image/svg+xml",
            txt: "text/plain",
            zip: "application/zip",
          };
          if (path === "/source.zip") {
            res.setHeader("Content-Disposition", 'attachment; filename="hackathon-kit-source.zip"');
          }
          res.setHeader(
            "Content-Type",
            path === "/" ? "text/html; charset=utf-8" : mime[path.split(".").at(-1)!],
          );
          return res.end(readFileSync(file));
        }
      }
      json(res, 404, { error: "Not found." });
    } catch (e) {
      if (e instanceof RequestError) {
        if (e.status === 401 && e.message.includes("invitation"))
          misses.set(peer, (misses.get(peer) ?? 0) + 1);
        return json(res, e.status, { error: e.message });
      }
      if (e instanceof Error && e.message.includes("UNIQUE constraint failed"))
        return json(res, 409, { error: "That name or time is already taken." });
      json(res, 500, { error: "Request failed." });
    }
  });
  return {
    server,
    close: async () => {
      await new Promise<void>((done) => server.close(() => done()));
      db.close();
    },
  };
}
