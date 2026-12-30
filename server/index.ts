import { createApp } from "./app.ts";
import { dataPath } from "./db.ts";

const demo = process.argv.includes("--demo");
const port = Number(process.env.KIT_PORT ?? 3000);
const origin = process.env.KIT_ORIGIN ?? "http://localhost:" + port;
const app = createApp({ demo, dbPath: demo ? ":memory:" : dataPath(), origin });
const host = process.env.KIT_CONTAINER === "1" ? "0.0.0.0" : "127.0.0.1";
app.server.listen(port, host, () =>
  console.log("Hackathon Kit " + (demo ? "(ephemeral demo) " : "") + origin),
);
process.once("SIGTERM", () => void app.close());
process.once("SIGINT", () => void app.close());
