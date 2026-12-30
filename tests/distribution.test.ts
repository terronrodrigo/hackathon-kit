import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempDisposableSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { unzipSync } from "fflate";

test("release archive is deterministic, excludes operator data and carries the exact license", () => {
  using temp = mkdtempDisposableSync(join(tmpdir(), "kit-release-"));
  const root = temp.path;
  const files = JSON.parse(readFileSync("scripts/source-files.json", "utf8")) as string[];
  for (const path of files) {
    mkdirSync(join(root, dirname(path)), { recursive: true });
    copyFileSync(path, join(root, path));
  }
  mkdirSync(join(root, ".data"));
  for (const file of [".env", ".data/kit.sqlite", "server/local-notes.ts", "trial.sqlite"]) {
    writeFileSync(join(root, file), "synthetic operator data");
  }
  const build = (tz: string) => spawnSync(process.execPath, [resolve("scripts/source.mjs")], {
    cwd: root, env: { TZ: tz }, encoding: "utf8",
  });
  const result = build("UTC");
  assert.equal(result.status, 0, result.stderr);
  const archive = readFileSync(join(root, "dist/source.zip"));
  const entries = unzipSync(archive);
  assert.deepEqual(Object.keys(entries).sort(), files.map((f) => "hackathon-kit/" + f).sort());
  for (const path of files) {
    assert.ok(readFileSync(path).equals(entries["hackathon-kit/" + path]), path);
  }
  assert.deepEqual(readFileSync(join(root, "dist/LICENSE.txt")), readFileSync("LICENSE"));
  assert.equal(build("Asia/Tokyo").status, 0);
  assert.deepEqual(readFileSync(join(root, "dist/source.zip")), archive);
  writeFileSync(join(root, "LICENSE"), "not the approved license");
  assert.notEqual(build("UTC").status, 0);
});
