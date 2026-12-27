import type { OxlintConfig } from "oxlint";

import { networkMockPath } from "../paths.ts";

export const overridesConfig: OxlintConfig = {
  // この overrides の files は、このファイルの場所ではなく、extends する weather/oxlint.config.ts の場所を基準にする。
  // 読み込んだ overrides は、読み替えずに、extends した側の overrides の前に連結されるため
  // https://github.com/oxc-project/oxc/blob/oxlint_v1.94.0/crates/oxc_linter/src/config/oxlintrc.rs#L447-L448
  overrides: [
    {
      // Worker は処理を default export で渡し、oxfmt・oxlint・Playwright・Vitest も設定を default export で受け取るため
      // https://developers.cloudflare.com/workers/reference/migrate-to-module-workers/ https://vitest.dev/config/
      // https://github.com/oxc-project/oxc/blob/oxlint_v1.97.0/apps/oxlint/src/js_config.rs#L80-L85 https://github.com/oxc-project/oxc/blob/oxfmt_v0.82.0/apps/oxfmt/src-js/cli/js_config.ts#L3-L12
      // https://github.com/microsoft/playwright/blob/v1.65.1/docs/src/test-configuration-js.md?plain=1#L17
      files: [
        "src/index.ts",
        "oxfmt.config.ts",
        "oxlint.config.ts",
        "playwright.config.ts",
        "vitest.config.ts",
      ],
      rules: { "import/no-default-export": "off" },
    },
    {
      // 分けて書いた規則のファイルを、すべて読み込むため
      files: ["oxlint.config.ts"],
      rules: { "import/max-dependencies": "off" },
    },
    {
      // 親のディレクトリを通すほかに、ほかの設定と共有する値を import する書き方がないため
      files: ["oxfmt.config.ts", "oxlint/overrides.ts"],
      rules: { "import/no-relative-parent-imports": "off" },
    },
    {
      // Workers のランタイムで使う fetch・caches・Response などを、nursery の eslint/no-undef に未定義と判定させないため。既定の環境は ECMAScript のグローバル変数だけ
      // https://github.com/oxc-project/oxc/blob/oxlint_v1.94.0/crates/oxc_linter/src/config/env.rs#L65-L68
      env: { serviceworker: true },
      files: ["src/**/*.ts"],
    },
    {
      // MSW を有効にするフックと後片付けのフックは、Cloudflare の手順どおり、Vitest の setupFiles で最上位に書くため
      // https://developers.cloudflare.com/workers/testing/vitest-integration/mock-outbound-requests/
      files: [networkMockPath],
      rules: { "vitest/no-hooks": "off", "vitest/require-top-level-describe": "off" },
    },
    {
      // テストの入力と期待値は、CONTRIBUTING.md の方針で定数にせず、そのまま書くため
      files: ["integration/**/*.test.ts", "src/**/*.test.ts"],
      rules: {
        "eslint/no-magic-numbers": "off",
        // 組み込みの API がコールバックに渡す値は、matchAll の結果のように readonly の型ではないため、型を書かない引数は対象にしない
        "typescript/prefer-readonly-parameter-types": ["error", { ignoreInferredTypes: true }],
      },
    },
  ],
};
