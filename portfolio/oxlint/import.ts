import type { OxlintConfig } from "oxlint";

export const importConfig: OxlintConfig = {
  rules: {
    // パッケージの import は、拡張子を付けると書けないものがあり、直せない指摘になるため、拡張子を求めない
    // https://github.com/oxc-project/oxc/blob/oxlint_v1.94.0/crates/oxc_linter/src/rules/import/extensions.rs#L195-L198
    "import/extensions": ["error", "always", { checkTypeImports: true, ignorePackages: true }],
    "import/first": ["error", "absolute-first"],
    // コメントを次の文として数えさせる。exactCount だけでは間のコメント行も空行の数に入り、import・空行・コメント・文の並びが報告されるため
    // https://github.com/oxc-project/oxc/blob/oxlint_v1.94.0/crates/oxc_linter/src/rules/import/newline_after_import.rs#L457-L475
    "import/newline-after-import": ["error", { considerComments: true, exactCount: true }],
    "import/no-absolute-path": ["error", { amd: true }],
    "import/no-anonymous-default-export": ["error", { allowCallExpression: false }],
    "import/no-commonjs": ["error", { allowConditionalRequire: false }],
    "import/no-cycle": ["error", { ignoreTypes: false }],
    "import/no-dynamic-require": ["error", { esmodule: true }],
    // 有効にすると、import/no-default-export と合わせて、default でも名前付きでも export できなくなるため
    "import/no-named-export": "off",
    // Astro は、ページで使う CSS を値を受け取らない import で読み込むため
    // https://docs.astro.build/en/guides/styling/#import-a-local-stylesheet
    "import/no-unassigned-import": ["error", { allow: ["**/*.css"] }],
    // 有効にすると、import/no-default-export と合わせて、型でない値の export が 1 つだけのモジュールは、default でも名前付きでも export できなくなるため
    // https://github.com/oxc-project/oxc/blob/oxlint_v1.94.0/crates/oxc_linter/src/rules/import/prefer_default_export.rs#L100-L115
    "import/prefer-default-export": "off",
  },
};
