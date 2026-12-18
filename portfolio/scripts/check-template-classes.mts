import { globSync, readFileSync } from "node:fs";
import process from "node:process";

import { templateClasses } from "./template-classes.mts";

const failed = 1,
  hint =
    "テンプレートの class・class:list に、クラスを文字列で書かない。frontmatter の styles か classes に書き、その値を渡す",
  none = 0,
  reports: string[] = [];

for (const file of globSync("src/**/*.astro")) {
  // 読むのは、globSync が src/ から集めた .astro のファイルだけのため
  // oxlint-disable-next-line security/detect-non-literal-fs-filename
  for (const place of templateClasses(readFileSync(file, "utf8"))) {
    reports.push(`${file}:${place}`);
  }
}

if (reports.length > none) {
  process.stderr.write(`${[...reports, hint].join("\n")}\n`);
  process.exitCode = failed;
}
