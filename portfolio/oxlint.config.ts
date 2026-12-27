import type { OxlintConfig } from "oxlint";

import { globalCss } from "./oxfmt.config.ts";
import { eslintConfig } from "./oxlint/eslint.ts";
import { importConfig } from "./oxlint/import.ts";
import { jsdocConfig } from "./oxlint/jsdoc.ts";
import { nodeConfig } from "./oxlint/node.ts";
import { overridesConfig } from "./oxlint/overrides.ts";
import { oxcConfig } from "./oxlint/oxc.ts";
import { playwrightConfig } from "./oxlint/playwright.ts";
import { promiseConfig } from "./oxlint/promise.ts";
import { securityConfig } from "./oxlint/security.ts";
import { tailwindConfig } from "./oxlint/tailwind.ts";
import { typescriptConfig } from "./oxlint/typescript.ts";
import { unicornConfig } from "./oxlint/unicorn.ts";
import { vitestConfig } from "./oxlint/vitest.ts";

const browserFontSize = 16,
  config: OxlintConfig = {
    categories: {
      correctness: "error",
      nursery: "error",
      pedantic: "error",
      perf: "error",
      restriction: "error",
      style: "error",
      suspicious: "error",
    },
    // 規則と overrides は oxlint/ のファイルに書く。extends 先の settings・env・globals・ignorePatterns は読み込まれないため、それらはここに書く
    // https://github.com/oxc-project/oxc/blob/oxlint_v1.94.0/crates/oxc_linter/src/config/oxlintrc.rs#L423-L483
    extends: [
      eslintConfig,
      typescriptConfig,
      unicornConfig,
      oxcConfig,
      importConfig,
      promiseConfig,
      nodeConfig,
      jsdocConfig,
      securityConfig,
      tailwindConfig,
      playwrightConfig,
      vitestConfig,
      overridesConfig,
    ],
    options: {
      denyWarnings: true,
      reportUnusedDisableDirectives: "error",
      // ESLint の検査を止める eslint-disable のコメントで、oxlint の検査まで止めないため。oxlint の検査を止めるときは oxlint-disable を使う
      respectEslintDisableDirectives: false,
      typeAware: true,
      typeCheck: true,
    },
    // 既定の eslint・typescript・unicorn・oxc も並べる。plugins を書くと、既定のプラグインが外れるため。
    // Vitest のテストがなくても、e2e の .spec.ts に効く規則があるため、vitest も並べる。JSX・Vue のファイルや Jest のテストを足すときは、それを検査するプラグインも足す
    // https://oxc.rs/docs/guide/usage/linter/plugins.html https://github.com/oxc-project/oxc/blob/oxlint_v1.94.0/crates/oxc_linter/src/frameworks.rs#L79-L92
    plugins: ["eslint", "typescript", "unicorn", "oxc", "import", "promise", "node", "vitest"],
    settings: {
      "better-tailwindcss": {
        entryPoint: globalCss,
        // 指定しないと、h-[14px] を h-3.5 のように px から目盛りの値へ置き換えないため、ブラウザの既定の 16px を指定する
        // https://github.com/schoero/eslint-plugin-better-tailwindcss/blob/v4.11.0/docs/rules/enforce-canonical-classes.md?plain=1#L33
        rootFontSize: browserFontSize,
        // 既定では変数のオブジェクトの値を検査しないため、要素ごとのクラスを styles のオブジェクトにまとめても検査させる
        // https://github.com/schoero/eslint-plugin-better-tailwindcss/blob/v4.11.0/docs/configuration/advanced.md?plain=1#L169-L171
        selectors: {
          extends: [{ kind: "variable", match: [{ type: "objectValues" }], name: "^styles?$" }],
        },
      },
    },
  };

export default config;
