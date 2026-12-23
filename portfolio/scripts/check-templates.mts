import { globSync, readFileSync } from "node:fs";
import process from "node:process";

import { templateClasses, templateScripts, templateStyles } from "./templates.mts";

interface Check {
  readonly hint: string;
  readonly inspect: (source: string) => string[];
}

const checks: readonly Check[] = [
    {
      hint: "テンプレートの class・class:list に、クラスを文字列で書かない。frontmatter の styles か classes に書き、その値を渡す",
      inspect: templateClasses,
    },
    {
      hint: "テンプレートに <style> と style 属性を書かない。スタイルは Tailwind のクラスで書く",
      inspect: templateStyles,
    },
    {
      hint: "<script> に JS・TypeScript を直接書かない。.ts のファイルに書いて src で読み、knip.jsonc の entry にも足す",
      inspect: templateScripts,
    },
  ],
  failed = 1,
  files = globSync("src/**/*.astro"),
  none = 0,
  reports: string[] = [];

for (const { hint, inspect } of checks) {
  const places: string[] = [];
  for (const file of files) {
    // 読むのは、globSync が src/ から集めた .astro のファイルだけのため
    // oxlint-disable-next-line security/detect-non-literal-fs-filename
    for (const place of inspect(readFileSync(file, "utf8"))) {
      places.push(`${file}:${place}`);
    }
  }
  if (places.length > none) {
    reports.push(...places, hint);
  }
}

if (reports.length > none) {
  process.stderr.write(`${reports.join("\n")}\n`);
  process.exitCode = failed;
}
