import { readFileSync, writeFileSync } from "node:fs";
const licenses = ["react", "react-dom", "scheduler", "lucide-react"].map((name) => {
  const dir = "node_modules/" + name + "/";
  const { version } = JSON.parse(readFileSync(dir + "package.json", "utf8"));
  return name + " " + version + "\n\n" + readFileSync(dir + "LICENSE", "utf8");
});
writeFileSync("dist/NOTICE.txt", licenses.join("\n\n"));
