import { globSync, readFileSync } from "node:fs";

// ページに出す文字を書くファイルの中身。文字をほかの種類のファイルにも書くときは、ここに足す
const siteTexts: string[] = [];

for (const file of globSync("src/**/*.{astro,md,ts}")) {
  // 読むのは、globSync が src/ から集めたファイルだけのため
  // oxlint-disable-next-line security/detect-non-literal-fs-filename
  siteTexts.push(readFileSync(file, "utf8"));
}

export { siteTexts };
