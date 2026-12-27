import type { OxlintConfig } from "oxlint";

export const playwrightConfig: OxlintConfig = {
  // この overrides の files は、このファイルの場所ではなく、extends する portfolio/oxlint.config.ts の場所を基準にする
  // https://github.com/oxc-project/oxc/blob/oxlint_v1.94.0/crates/oxc_linter/src/config/oxlintrc.rs#L447-L448
  overrides: [
    {
      // プラグインの規則は、次のものを除いてすべて並べる。require-hook は、最上位の処理をフックに移すよう求める規則で、フックを使わせない no-hooks のもとでは、その直し方を取れないため。
      // 禁止する対象を決めていないため、no-restricted-locators・no-restricted-matchers・no-restricted-roles も除く
      // https://github.com/mskelton/eslint-plugin-playwright/blob/v2.12.2/src/plugin.ts#L72-L140 https://github.com/mskelton/eslint-plugin-playwright/blob/v2.12.2/src/rules/require-hook.ts#L79
      files: ["e2e/**"],
      jsPlugins: ["eslint-plugin-playwright"],
      rules: {
        // テストはブラウザではなく Node.js で動くため、使う組み込みモジュールだけを許す。ほかのモジュールを使うときは、ここに足す
        "import/no-nodejs-modules": ["error", { allow: ["node:fs", "node:url"] }],
        // テストはファイルを読み込むときに定義するので、検査するページの一覧も最上位で同期で集めるため
        "node/no-sync": ["error", { allowAtRootLevel: true }],
        "playwright/consistent-spacing-between-blocks": "error",
        "playwright/expect-expect": "error",
        "playwright/max-expects": "error",
        "playwright/max-nested-describe": "error",
        "playwright/missing-playwright-await": ["error", { includePageLocatorMethods: true }],
        "playwright/no-action-timeout": "error",
        "playwright/no-commented-out-tests": "error",
        "playwright/no-conditional-expect": "error",
        "playwright/no-conditional-in-test": "error",
        "playwright/no-duplicate-hooks": "error",
        "playwright/no-duplicate-slow": "error",
        "playwright/no-element-handle": "error",
        "playwright/no-eval": "error",
        "playwright/no-export": "error",
        "playwright/no-focused-test": "error",
        "playwright/no-force-option": "error",
        "playwright/no-get-by-title": "error",
        "playwright/no-hooks": "error",
        "playwright/no-identical-title": "error",
        "playwright/no-magic-timeouts": "error",
        "playwright/no-nested-step": "error",
        "playwright/no-networkidle": "error",
        "playwright/no-nth-methods": "error",
        "playwright/no-page-pause": "error",
        "playwright/no-raw-locators": "error",
        "playwright/no-skipped-test": ["error", { disallowFixme: true }],
        "playwright/no-slowed-test": "error",
        "playwright/no-standalone-expect": "error",
        "playwright/no-template-literal-title": "error",
        "playwright/no-test-return-statement": "error",
        "playwright/no-unnecessary-assertions": "error",
        "playwright/no-unsafe-references": "error",
        "playwright/no-unused-locators": "error",
        "playwright/no-useless-await": "error",
        "playwright/no-useless-not": "error",
        "playwright/no-wait-for-navigation": "error",
        "playwright/no-wait-for-selector": "error",
        "playwright/no-wait-for-timeout": "error",
        "playwright/prefer-comparison-matcher": "error",
        "playwright/prefer-ending-with-an-expect": "error",
        "playwright/prefer-equality-matcher": "error",
        "playwright/prefer-hooks-in-order": "error",
        "playwright/prefer-hooks-on-top": "error",
        "playwright/prefer-locator": "error",
        "playwright/prefer-lowercase-title": "error",
        "playwright/prefer-native-locators": "error",
        "playwright/prefer-strict-equal": "error",
        "playwright/prefer-to-be": "error",
        "playwright/prefer-to-contain": "error",
        "playwright/prefer-to-have-count": "error",
        "playwright/prefer-to-have-length": "error",
        "playwright/prefer-web-first-assertions": "error",
        // 既定では理由を求めない fail と slow にも求めるため、理由を求めるものをすべて並べる
        // https://github.com/mskelton/eslint-plugin-playwright/blob/v2.12.2/src/rules/require-annotation-reason.ts#L9
        "playwright/require-annotation-reason": [
          "error",
          { annotations: ["fail", "fixme", "skip", "slow"] },
        ],
        "playwright/require-soft-assertions": "error",
        "playwright/require-tags": "error",
        "playwright/require-to-pass-timeout": "error",
        "playwright/require-to-throw-message": "error",
        "playwright/require-top-level-describe": "error",
        "playwright/valid-describe-callback": "error",
        "playwright/valid-expect": "error",
        "playwright/valid-expect-in-promise": "error",
        // タグを打ち間違えたテストは、タグで選んで動かすときに選ばれず、気づかないまま動かなくなるため、使うタグを決める。タグを足すときは、ここにも足す
        "playwright/valid-test-tags": [
          "error",
          { allowedTags: ["@i18n", "@pages", "@theme", "@visual"] },
        ],
        "playwright/valid-title": ["error", { ignoreTypeOfStepName: false }],
        // テストやイベントのコールバックが受け取る Page などの型は、Playwright が決めていて readonly ではないため、型を書かない引数は対象にしない
        "typescript/prefer-readonly-parameter-types": ["error", { ignoreInferredTypes: true }],
        // 既定では .spec のファイルもテストとみなして Vitest の .test の名前を求めるが、e2e は Playwright のテストで、.spec にそろえているため
        // https://github.com/oxc-project/oxc/blob/oxlint_v1.94.0/crates/oxc_linter/src/rules/vitest/consistent_test_filename.rs#L31-L58
        "vitest/consistent-test-filename": ["error", { pattern: String.raw`.*\.spec\.ts$` }],
      },
    },
  ],
};
