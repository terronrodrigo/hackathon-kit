import { mkdirSync, writeFileSync } from "node:fs";
import { zipSync } from "fflate";
import { sourceFiles } from "./check-export.mjs";

const files = sourceFiles();
// Pin local ZIP timestamps so the same release is reproducible across time zones.
const entries = Object.fromEntries([...files].map(([path, bytes]) => ["hackathon-kit/" + path, bytes]));
const zip = zipSync(entries, { level: 6, mtime: new Date(2000, 0, 1) });
mkdirSync("dist", { recursive: true });
writeFileSync("dist/LICENSE.txt", files.get("LICENSE"));
writeFileSync("dist/source.zip", zip);
