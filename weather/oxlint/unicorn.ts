import type { OxlintConfig } from "oxlint";

export const unicornConfig: OxlintConfig = {
  rules: {
    "unicorn/filename-case": ["error", { multipleFileExtensions: false }],
    "unicorn/import-style": ["error", { checkExportFrom: true }],
    "unicorn/no-array-reduce": ["error", { allowSimpleOperations: false }],
    "unicorn/no-array-reverse": ["error", { allowExpressionStatement: false }],
    "unicorn/no-array-sort": ["error", { allowExpressionStatement: false }],
    "unicorn/no-instanceof-builtins": ["error", { strategy: "strict", useErrorIsError: true }],
    "unicorn/no-null": ["error", { checkStrictEquality: true }],
    "unicorn/no-typeof-undefined": ["error", { checkGlobalVariables: true }],
    // 大文字を求めるこの規則が、16 進数の数字を小文字に整形する oxfmt と食い違うため。この規則にはオプションがなく、小文字を求めさせられない
    // https://github.com/oxc-project/oxc/blob/oxfmt_v0.79.0/crates/oxc_formatter_core/src/spec/number.rs#L83 https://github.com/oxc-project/oxc/blob/oxlint_v1.94.0/crates/oxc_linter/src/rules/unicorn/number_literal_case.rs#L38
    "unicorn/number-literal-case": "off",
    "unicorn/prefer-at": ["error", { checkAllIndexAccess: true }],
    "unicorn/prefer-number-properties": ["error", { checkInfinity: true }],
  },
};
