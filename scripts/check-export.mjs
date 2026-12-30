import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, lstatSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

// Only inspect prospective source files. Never print matched strings or paths.
function archiveFiles(dir = "") {
  const result = [];
  for (const entry of readdirSync(dir || ".", { withFileTypes: true })) {
    if (!dir && entry.isDirectory() && ["node_modules", "dist"].includes(entry.name)) continue;
    const path = dir + entry.name;
    if (entry.isDirectory() && /^(server|web|tests|docs|lib|scripts|\.github|\.github\/workflows)$/.test(path)) {
      result.push(...archiveFiles(path + "/"));
    } else {
      result.push(path);
    }
  }
  return result;
}

const allowed =
  /^(?:LICENSE|scripts\/source-files\.json|\.github\/workflows\/[\w-]+\.yml|(?:server|lib|tests|web|scripts|docs)\/[\w.-]+\.(?:tsx?|css|svg|sql|mjs|md)|[A-Z][\w.-]*\.md|shared\.ts|[.]gitignore|[.]dockerignore|Dockerfile|compose\.yaml|package(?:-lock)?\.json|index\.html|tsconfig\.json)$/;
const patterns = [
  /-----BEGIN (?:[\w ]+ )?PRIVATE KEY-----/,
  /\b(?:gh[pousr]_|github_pat_|xox[baprs]-|sk-(?:proj-)?|AKIA|re_)[A-Za-z0-9_-]{18,}/,
  /(?:postgres(?:ql)?|mysql|redis|https?):\/\/[^:/\s]+:[^@/\s]+@/i,
  /\b(token|password|secret|api_?key)\s*[:=]\s*["'][a-z0-9+_./-]{18,}["']/i,
  /\b[a-z0-9._%+-]+@(?!example\.(?:test|org|com|net)\b)[a-z0-9.-]+\.[a-z]{2,}\b/i,
  /(?:\/Users\/|\/home\/)[\w.-]+\//,
];

// Only the approved source list can be exported. Never report matched data or paths.
export function sourceFiles(root = ".") {
  const list = JSON.parse(readFileSync(join(root, "scripts/source-files.json"), "utf8"));
  if (!Array.isArray(list) || !list.length || new Set(list).size !== list.length)
    throw Error("Invalid source inventory.");
  const files = new Map();
  for (const [i, path] of list.entries()) {
    if (typeof path !== "string" || !allowed.test(path))
      throw Error("Unexpected path at source index " + i);
    const parts = path.split("/");
    for (let j = 1; j < parts.length; j++) {
      if (!lstatSync(join(root, ...parts.slice(0, j))).isDirectory())
        throw Error("Invalid source directory at index " + i);
    }
    const file = join(root, path);
    const stat = lstatSync(file);
    if (!stat.isFile() || stat.size > 1500000)
      throw Error("Invalid source file at index " + i);
    const bytes = readFileSync(file);
    const contents = bytes.toString("utf8");
    if (contents.includes("\0") || patterns.some((re) => re.test(contents)))
      throw Error("Review sensitive marker at source index " + i);
    files.set(path, bytes);
  }
  const hash = createHash("sha256").update(files.get("LICENSE")).digest("hex");
  if (hash !== "0d96a4ff68ad6d4b6f1f30f713b18d5184912ba8dd389f86aa7710db079abcb0")
    throw Error("The GNU AGPL v3 license does not match the verified text.");
  const pkg = JSON.parse(files.get("package.json"));
  const lock = JSON.parse(files.get("package-lock.json"));
  if (pkg.license !== "AGPL-3.0-only" || pkg.license !== lock.packages[""].license ||
      !pkg.private || pkg.version !== lock.version || pkg.version !== lock.packages[""].version)
    throw Error("Check the private package and license metadata.");
  return files;
}

if (import.meta.main) {
  const files = sourceFiles();
  const check = (path) => {
    if (!files.has(path)) throw Error("Unreviewed source file. Check the source inventory.");
  };
  if (existsSync(".git")) {
    const paths = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "-z"], {
      encoding: "utf8",
    }).split("\0").filter(Boolean);
    paths.forEach(check);
  } else {
    archiveFiles().forEach(check);
  }
  console.log("Inspected", files.size, "source files; 0 flagged.");
}
