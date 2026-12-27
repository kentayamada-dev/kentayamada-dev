import type { OxlintConfig } from "oxlint";

export const vitestConfig: OxlintConfig = {
  rules: {
    // 既定では describe のなかだけ it を求めるため、どこでも test に揃える
    // https://oxc.rs/docs/guide/usage/linter/rules/vitest/consistent-test-it
    "vitest/consistent-test-it": ["error", { fn: "test", withinDescribe: "test" }],
    // 有効にすると、prefer-importing-vitest-globals と逆を求めるため。Vitest の globals を有効にしないので、使う関数は vitest から import させる
    // https://oxc.rs/docs/guide/usage/linter/rules/vitest/no-importing-vitest-globals
    "vitest/no-importing-vitest-globals": "off",
    // 既定ではすべてのテストに expect.assertions を求めるため、呼ばれずに通りうる、コールバックやループのなかの expect があるテストに限る
    // https://oxc.rs/docs/guide/usage/linter/rules/vitest/prefer-expect-assertions
    "vitest/prefer-expect-assertions": [
      "error",
      { onlyFunctionsWithExpectInCallback: true, onlyFunctionsWithExpectInLoop: true },
    ],
    // 最上位の関数呼び出しをフックに移すよう求める規則で、テストのない src/ のファイルでも報告し、e2e では playwright/no-hooks がフックを使わせないため
    // https://github.com/oxc-project/oxc/blob/oxlint_v1.95.0/crates/oxc_linter/src/rules/vitest/require_hook.rs#L31 https://github.com/oxc-project/oxc/blob/oxlint_v1.95.0/crates/oxc_linter/src/rules/vitest/require_hook.rs#L267
    "vitest/require-hook": "off",
    // Vitest のテストは外に通信しないため、テストごとのタイムアウトを書かず、Vitest の既定のタイムアウトに任せる
    // https://oxc.rs/docs/guide/usage/linter/rules/vitest/require-test-timeout
    "vitest/require-test-timeout": "off",
  },
};
