import type { OxlintConfig } from "oxlint";

export const jsdocConfig: OxlintConfig = {
  // CONTRIBUTING.md の方針で JSDoc は書かないため、どこに書いた JSDoc も報告させる。組み込みの jsdoc プラグインは、書いた JSDoc の中身しか検査しない。
  // 組み込みのプラグインの名前の jsdoc は JS プラグインに使えないため、別名で読み込む
  // https://github.com/gajus/eslint-plugin-jsdoc/blob/v65.6.1/docs/rules/no-restricted-syntax.md?plain=1#L50-L53 https://github.com/oxc-project/oxc/blob/oxlint_v1.94.0/crates/oxc_linter/src/config/external_plugins.rs#L127-L147
  jsPlugins: [{ name: "jsdoc-js", specifier: "eslint-plugin-jsdoc" }],
  rules: {
    "jsdoc-js/no-restricted-syntax": [
      "error",
      { contexts: [{ comment: "JsdocBlock", context: "any", message: "JSDoc は書かない" }] },
    ],
  },
};
