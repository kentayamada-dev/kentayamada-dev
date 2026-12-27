import type { OxlintConfig } from "oxlint";

export const overridesConfig: OxlintConfig = {
  // この overrides の files は、このファイルの場所ではなく、extends する portfolio/oxlint.config.ts の場所を基準にする。
  // 読み込んだ overrides は、読み替えずに、extends した側の overrides の前に連結されるため
  // https://github.com/oxc-project/oxc/blob/oxlint_v1.94.0/crates/oxc_linter/src/config/oxlintrc.rs#L447-L448
  overrides: [
    {
      // Astro の frontmatter で使う Astro グローバルと、URL などのグローバル変数を、nursery の eslint/no-undef に未定義と判定させないため。
      // 既定の環境は ECMAScript のグローバル変数だけ
      // https://docs.astro.build/en/reference/api-reference/ https://github.com/oxc-project/oxc/blob/oxlint_v1.94.0/apps/oxlint/src-js/generated/envs.ts#L43-L46
      // https://github.com/oxc-project/oxc/blob/oxlint_v1.94.0/crates/oxc_linter/src/config/env.rs#L65-L68
      env: { astro: true, browser: true },
      files: ["**/*.astro"],
      // 切り出した frontmatter と <script> を、oxlint は別々に検査し、import・export のないものをスクリプトと見分けられないと報告する。
      // 中身のない <script> も報告されるため、検査させない
      // https://github.com/oxc-project/oxc/blob/oxlint_v1.94.0/crates/oxc_linter/src/loader/partial_loader/astro.rs#L23-L32 https://github.com/oxc-project/oxc/blob/oxlint_v1.94.0/crates/oxc_linter/src/rules/import/unambiguous.rs#L54-L58
      rules: { "import/unambiguous": "off" },
    },
    {
      // Astro・cf・ESLint・oxfmt・oxlint・Playwright・Vite の設定ファイルは、設定を default export で渡す形のため
      // https://docs.astro.build/en/guides/configuring-astro/#the-astro-config-file
      // https://github.com/eslint/eslint/blob/v10.16.0/docs/src/use/configure/configuration-files.md?plain=1#L795-L805
      // https://github.com/oxc-project/oxc/blob/oxlint_v1.97.0/apps/oxlint/src/js_config.rs#L80-L85 https://github.com/oxc-project/oxc/blob/oxfmt_v0.82.0/apps/oxfmt/src-js/cli/js_config.ts#L3-L12
      // https://github.com/microsoft/playwright/blob/v1.65.1/docs/src/test-configuration-js.md?plain=1#L17
      // https://github.com/cloudflare/workers-sdk/blob/%40cloudflare/config%401.3.1/packages/config/src/definition.ts#L155-L193 https://github.com/vitejs/vite/blob/v8.4.2/docs/config/index.md?plain=1#L9-L23
      files: [
        "astro.config.ts",
        "cloudflare.config.ts",
        "eslint.config.ts",
        "oxfmt.config.ts",
        "oxlint.config.ts",
        "playwright.config.ts",
        "vite.preview.config.ts",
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
      files: ["oxfmt.config.ts", "oxlint/tailwind.ts"],
      rules: { "import/no-relative-parent-imports": "off" },
    },
    {
      // Node で動く Astro と Playwright の設定ファイルで使う URL・structuredClone などを、eslint/no-undef に未定義と判定させないため
      // https://github.com/oxc-project/oxc/blob/oxlint_v1.94.0/apps/oxlint/src-js/generated/envs.ts#L2237-L2320
      env: { node: true },
      files: ["astro.config.ts", "playwright.config.ts"],
    },
    {
      // ブラウザではなく Node.js で動くスクリプトなので、使う組み込みモジュールだけを許す。ほかのモジュールを使うときは、ここに足す
      files: ["scripts/**"],
      rules: {
        "import/no-nodejs-modules": ["error", { allow: ["node:fs", "node:process"] }],
        // 検査する .astro を、最上位で同期で集めて読むため
        "node/no-sync": ["error", { allowAtRootLevel: true }],
      },
    },
    {
      // 使うグローバル変数を、eslint/no-undef に未定義と判定させないため。env の node で許すと、node:process から import する process が、eslint/no-shadow に重複と報告される
      files: ["scripts/pins.mts", "scripts/pins.test.mts"],
      globals: {
        AbortSignal: "readonly",
        Response: "readonly",
        URL: "readonly",
        fetch: "readonly",
      },
    },
    {
      // 親のディレクトリを通すほかに、scripts/ と src/ のあいだで import する書き方がないため
      files: ["scripts/pins.mts", "src/content.config.ts"],
      rules: { "import/no-relative-parent-imports": "off" },
    },
    {
      files: ["scripts/**/*.test.mts"],
      rules: {
        // テストの入力と期待値は、CONTRIBUTING.md の方針で定数にせず、そのまま書くため
        "eslint/no-magic-numbers": "off",
        // GitHub の API が、値のない項目に null を返すため
        "unicorn/no-null": "off",
      },
    },
    {
      // ブラウザで動く src/ の TypeScript で使う document などを、eslint/no-undef に未定義と判定させないため
      env: { browser: true },
      files: ["src/**/*.ts"],
    },
    {
      // 配列にだけ分割代入を求める。src では、eslint.config.ts の no-restricted-syntax がオブジェクトの分割代入を禁止するため
      files: ["src/**/*.{astro,ts}"],
      rules: {
        "eslint/prefer-destructuring": [
          "error",
          { array: true, object: false },
          { enforceForDeclarationWithTypeAnnotation: true },
        ],
      },
    },
    {
      // <script> の src で読むファイルは、Astro がモジュールにするため、import・export がなくてもよい
      // https://github.com/withastro/docs/blob/ca1ae0c1883582b7e9bf99835b6e1871f44a37f9/src/content/docs/en/guides/client-side-scripts.mdx?plain=1#L46
      files: ["src/components/**/*.ts"],
      rules: { "import/unambiguous": "off" },
    },
    {
      // ミドルウェアが受け取る APIContext や、ブラウザのイベントの型は、Astro と TypeScript が決めていて readonly ではないため、型を書かない引数は対象にしない
      // https://github.com/withastro/astro/blob/astro%407.4.13/packages/astro/src/types/public/context.ts#L60
      files: ["src/components/**/*.ts", "src/middleware.ts"],
      rules: {
        "typescript/prefer-readonly-parameter-types": ["error", { ignoreInferredTypes: true }],
      },
    },
  ],
};
