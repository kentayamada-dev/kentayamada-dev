import type { OxfmtConfig } from "./.github/oxfmt/node_modules/oxfmt/dist/index.js";
import { jsoncOverride } from "./.github/oxfmt/jsonc-override.mts";

const config: OxfmtConfig = {
  // portfolio/ と weather/ は、それぞれの検査のワークフローが、それぞれの oxfmt.config.ts の設定で検査するため、ここでは整形しない
  // n8n/workflows/ は n8n のワークフローのバックアップが書き出す JSON で、整形してもバックアップのたびに元の形に戻るため
  ignorePatterns: ["/portfolio/", "/weather/", "/n8n/workflows/"],
  objectWrap: "collapse",
  // 見出しの行が 1 行に収まらない表の列を揃えさせず、セルを 1 つ変えただけで表のすべての行が変わらないようにする
  // never は段落を 1 行にまとめるが、両側が日本語の文字の改行は残す。proseWrap は YAML にも効くため、.md だけに指定する
  // https://github.com/oxc-project/oxc/blob/oxfmt_v0.80.0/crates/oxc_formatter_markdown/src/print/table.rs https://github.com/oxc-project/oxc/blob/oxfmt_v0.80.0/crates/oxc_formatter_markdown/src/print/text.rs https://oxc.rs/docs/guide/usage/formatter/config-file-reference.html
  overrides: [{ files: ["**/*.md"], options: { proseWrap: "never" } }, jsoncOverride],
  sortPackageJson: { sortScripts: true },
};

export default config;
