import { readFileSync, writeFileSync } from "node:fs";
const files = [
  "react",
  "react-dom",
  "scheduler",
  "lucide-react",
  "sql.js",
  "@fontsource-variable/manrope",
];
const notices = files.map((name) =>
  [name, readFileSync("node_modules/" + name + "/LICENSE", "utf8")].join(
    "\n\n",
  ),
);
writeFileSync("dist/THIRD_PARTY.txt", notices.join("\n\n"));
