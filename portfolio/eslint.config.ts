import css from "@eslint/css";
import { meta, parse, parseForESLint } from "@typescript-eslint/parser";
import type { Linter } from "eslint";
import baselineJs from "eslint-plugin-baseline-js";
import type { Config } from "eslint/config";
import { defineConfig } from "eslint/config";

import { templateScripts } from "./scripts/templates.mts";

const astroScripts: Linter.Processor = {
    postprocess: (messages): Linter.LintMessage[] => messages.flat(),
    preprocess: (source): Linter.ProcessorFile[] =>
      templateScripts(source).map((text): Linter.ProcessorFile => ({
        filename: "script.ts",
        text,
      })),
  },
  // 対象のブラウザがそろって対応している機能だけを許す。.browserslistrc の年を変えるときは、ここも同じ年に合わせる
  baselineYear = 2025,
  config: Config[] = defineConfig(
    { files: ["**/*.astro"], processor: astroScripts },
    {
      // 型がないと見分けられないメソッドやプロパティを、oxlint は JS のプラグインに型の情報を渡さずに見逃すため、ESLint で検査する
      // https://github.com/oxc-project/oxc/blob/oxlint_v1.97.0/apps/oxlint/src-js/plugins/source_code.ts#L234
      files: ["**/*.ts"],
      languageOptions: {
        parser: { meta, parse, parseForESLint },
        parserOptions: {
          projectService: {
            // .astro から取り出した <script> は、ディスクになく tsconfig.json の include に入らないため。** は使えないので、深さごとに書く
            // https://github.com/typescript-eslint/typescript-eslint/blob/v8.76.0/docs/packages/Parser.mdx?plain=1#L433-L447
            allowDefaultProject: ["src/*/*.astro/*.ts", "src/*/*/*.astro/*.ts"],
            defaultProject: "tsconfig.json",
          },
          tsconfigRootDir: import.meta.dirname,
        },
      },
      plugins: { "baseline-js": { rules: baselineJs.rules } },
      rules: {
        // これらの機能は、use-baseline の判定によらず、使うと報告させる。使うときは、ここから外す
        // https://github.com/3ru/eslint-plugin-baseline-js/blob/v0.7.7/docs/website/content/docs/config.mdx?plain=1#L320-L332
        "baseline-js/no-atomics-pause": "error",
        "baseline-js/no-bigint64array": "error",
        "baseline-js/no-function-caller-arguments": "error",
        "baseline-js/no-math-sum-precise": "error",
        "baseline-js/no-temporal": "error",
        "baseline-js/use-baseline": [
          "error",
          {
            available: baselineYear,
            // Web API と JS の組み込みの判定は、指定しないと無効になるため
            // https://github.com/3ru/eslint-plugin-baseline-js/blob/v0.7.7/src/orchestrator/use-baseline.ts#L170-L171
            includeJsBuiltins: { preset: "type-aware" },
            includeWebApis: { preset: "type-aware" },
          },
        ],
        // 分割代入で取り出したメソッドやプロパティは、use-baseline が検査しないため
        // https://github.com/3ru/eslint-plugin-baseline-js/blob/v0.7.7/src/rules/feature-usage/builder.ts#L93-L104
        "no-restricted-syntax": [
          "error",
          {
            message:
              "オブジェクトの分割代入を使わず、object.property の形で書く。分割代入では、対象のブラウザが対応していない機能を使っても、検査で見逃すため",
            selector: "ObjectPattern",
          },
        ],
      },
    },
    {
      files: ["**/*.css"],
      language: "css/css",
      plugins: { css },
      rules: {
        "css/use-baseline": [
          "error",
          {
            // Tailwind の初期スタイルが textarea に付けるため
            // https://github.com/tailwindlabs/tailwindcss/blob/v4.3.5/packages/tailwindcss/preflight.css#L307-L309
            allowProperties: ["resize"],
            // Tailwind の open: は [open]・:popover-open・:open を :is() に並べ、:open に対応していないブラウザでも残りの 2 つが効くため
            // https://github.com/tailwindlabs/tailwindcss/blob/v4.3.5/packages/tailwindcss/src/variants.ts#L757
            allowSelectors: ["open"],
            available: baselineYear,
          },
        ],
      },
    },
  );

export default config;
