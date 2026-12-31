import css from "@eslint/css";
import { meta, parse, parseForESLint } from "@typescript-eslint/parser";
import { meta as astroMeta, parseForESLint as parseAstro } from "astro-eslint-parser";
import { rules as astroRules } from "eslint-plugin-astro";
import baselineJs from "eslint-plugin-baseline-js";
import type { Config } from "eslint/config";
import { defineConfig } from "eslint/config";
import { tailwind4 } from "tailwind-csstree";

// 対象のブラウザがそろって対応している機能だけを許す。.browserslistrc の年を変えるときは、ここも同じ年に合わせる
const baselineYear = 2025,
  codeParser = { meta, parse, parseForESLint },
  config: Config[] = defineConfig(
    {
      // 既定では、使われていない eslint-disable などのコメントは、警告が出るか何も出ないかで、終了コードが 0 のため
      // https://github.com/eslint/eslint/blob/v10.16.0/docs/src/use/configure/configuration-files.md?plain=1#L82-L83
      linterOptions: { reportUnusedDisableDirectives: "error", reportUnusedInlineConfigs: "error" },
    },
    {
      // 型がないと見分けられないメソッドやプロパティを、oxlint は JS のプラグインに型の情報を渡さずに見逃すため、ESLint で検査する
      // https://github.com/oxc-project/oxc/blob/oxlint_v1.97.0/apps/oxlint/src-js/plugins/source_code.ts#L234
      files: ["**/*.ts"],
      languageOptions: {
        parser: codeParser,
        parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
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
      // テンプレートと <style> は、oxlint が読まないため、ESLint で検査する
      // https://github.com/oxc-project/oxc/blob/oxlint_v1.96.0/crates/oxc_linter/src/loader/partial_loader/astro.rs#L23-L32
      // プラグインの規則を、すべてかける。名前を並べずに作り、プラグインを上げて増えた規則も有効にする。
      // アクセシビリティの規則は、プラグインが eslint-plugin-jsx-a11y-x を読み込んで動かすため、依存から外さない
      // https://github.com/ota-meshi/eslint-plugin-astro/blob/v3.2.3/src/a11y/load.ts#L54-L73
      extends: [
        {
          rules: Object.fromEntries(
            Object.keys(astroRules).map((name): [string, "error"] => [`astro/${name}`, "error"]),
          ),
        },
      ],
      files: ["**/*.astro"],
      languageOptions: {
        parser: { meta: astroMeta, parseForESLint: parseAstro },
        parserOptions: { parser: codeParser },
      },
      plugins: { astro: { rules: astroRules } },
      rules: {
        // 非推奨の規則で、不具合があっても直されないため
        // https://github.com/ota-meshi/eslint-plugin-astro/blob/v3.2.3/README.md?plain=1#L374-L382
        "astro/no-omitted-end-tags": "off",
        // つなぐクラスがなく、値を 1 つ渡すだけの class も、class:list に書き換えさせるため
        "astro/prefer-class-list-directive": "off",
        // 非推奨の規則のため
        "astro/valid-compile": "off",
        // クラスを Tailwind の規則で検査するのは oxlint だけのため、oxlint が読まない場所に、クラスとスタイルを書かせない
        "no-restricted-syntax": [
          "error",
          {
            message:
              "テンプレートの class・class:list に、クラスを文字列で書かない。frontmatter の styles か classes に書き、その値を渡す",
            // オブジェクトを渡した class:list では、[] で囲まないキーもクラス名になるため、文字列と一緒に止める
            // https://docs.astro.build/en/reference/directives-reference/#classlist
            selector:
              ':matches([name.name="class"], [name.namespace.name="class"][name.name.name="list"]) :matches(Literal[value=/^/], TemplateLiteral, Property[computed=false] > .key)',
          },
          {
            message:
              "テンプレートに <style> と style 属性を書かない。スタイルは Tailwind のクラスで書く",
            selector:
              ':matches(JSXOpeningElement, JSXAttribute, AstroShorthandAttribute, AstroTemplateLiteralAttribute)[name.name="style"]',
          },
        ],
      },
    },
    {
      // 自分で書いた CSS には、すべての規則をかける。名前を並べずに作り、プラグインを上げて増えた規則も有効にする
      extends: [
        {
          rules: Object.fromEntries(
            Object.keys(css.rules).map((name): [string, "error"] => [`css/${name}`, "error"]),
          ),
        },
      ],
      files: ["src/**/*.css"],
      language: "css/css",
      // @theme などの Tailwind の構文を、構文の誤りと報告させないため
      // https://github.com/eslint/css/blob/css-v2.0.1/README.md?plain=1#L270-L272
      languageOptions: { customSyntax: tailwind4 },
      plugins: { css },
      rules: {
        "css/use-baseline": ["error", { available: baselineYear }],
        // Tailwind の @import は読み込む側で層を分けていて、@custom-variant のなかは変種の定義で、どちらも層に入れるものではないため
        // https://github.com/tailwindlabs/tailwindcss/blob/v4.3.5/packages/tailwindcss/index.css
        "css/use-layers": "off",
      },
    },
    {
      // ビルドした CSS は、Tailwind が作る部分を直せないため、対象のブラウザで使えるかだけを検査する
      files: [".cloudflare/**/*.css"],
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
            // 箇条書きの記号と番号の色を typography が決める ::marker は、Safari 27.3 より前では一部のプロパティだけに対応するが、色は効き、フォントの指定は Firefox にだけ要るため
            // https://github.com/mdn/browser-compat-data/blob/6f4bc4aa3e618573af636bbf5bda6a273e7e4aed/css/selectors/marker.json
            allowSelectors: ["marker", "open"],
            available: baselineYear,
          },
        ],
      },
    },
  );

export default config;
