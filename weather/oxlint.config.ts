import type { OxlintConfig } from "oxlint";

import { eslintConfig } from "./oxlint/eslint.ts";
import { importConfig } from "./oxlint/import.ts";
import { jsdocConfig } from "./oxlint/jsdoc.ts";
import { nodeConfig } from "./oxlint/node.ts";
import { overridesConfig } from "./oxlint/overrides.ts";
import { oxcConfig } from "./oxlint/oxc.ts";
import { playwrightConfig } from "./oxlint/playwright.ts";
import { promiseConfig } from "./oxlint/promise.ts";
import { securityConfig } from "./oxlint/security.ts";
import { typescriptConfig } from "./oxlint/typescript.ts";
import { unicornConfig } from "./oxlint/unicorn.ts";
import { vitestConfig } from "./oxlint/vitest.ts";

const config: OxlintConfig = {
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
    playwrightConfig,
    vitestConfig,
    overridesConfig,
  ],
  options: {
    denyWarnings: true,
    reportUnusedDisableDirectives: "error",
    // ESLint は使わないため、eslint-disable のコメントでは検査を止めさせず、止めるときは oxlint-disable に限る
    respectEslintDisableDirectives: false,
    typeAware: true,
    typeCheck: true,
  },
  // 既定の eslint・typescript・unicorn・oxc も並べる。plugins を書くと、既定のプラグインが外れるため。JSX のファイルや Jest のテストを足すときは、それを検査するプラグインも足す
  // https://oxc.rs/docs/guide/usage/linter/plugins.html https://github.com/oxc-project/oxc/blob/oxlint_v1.94.0/crates/oxc_linter/src/frameworks.rs#L79-L92
  plugins: ["eslint", "typescript", "unicorn", "oxc", "import", "promise", "node", "vitest"],
};

export default config;
