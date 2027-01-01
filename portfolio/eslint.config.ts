import css from "@eslint/css";
import { meta, parse, parseForESLint } from "@typescript-eslint/parser";
import { meta as astroMeta, parseForESLint as parseAstro } from "astro-eslint-parser";
import { rules as astroRules } from "eslint-plugin-astro";
import baselineJs from "eslint-plugin-baseline-js";
import betterTailwindcss from "eslint-plugin-better-tailwindcss";
import type { Config } from "eslint/config";
import { defineConfig } from "eslint/config";
import { tailwind4 } from "tailwind-csstree";

// プラグインの規則を、すべて有効にする。名前を並べずに作り、プラグインを上げて増えた規則も有効にする
const allRules = (prefix: string, names: readonly string[]): Record<string, "error"> =>
    Object.fromEntries(names.map((name): [string, "error"] => [`${prefix}/${name}`, "error"])),
  // 対象のブラウザがそろって対応している機能だけを許す。.browserslistrc の年を変えるときは、ここも同じ年に合わせる
  baselineYear = 2025,
  // ブラウザの既定の文字サイズ（px）
  browserFontSize = 16,
  // クラスを折り返す幅。oxfmt の既定に合わせるため、.oxfmtrc.jsonc で printWidth を変えるときは、ここも合わせる
  // https://github.com/oxc-project/oxc/blob/oxfmt_v0.79.0/apps/oxfmt/src-js/config.generated.ts#L225-L228
  classWidth = 100,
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
      // テンプレートを oxlint が読まないため、クラスは、.ts に書くものも含めて ESLint で検査する
      extends: [{ rules: allRules("better-tailwindcss", Object.keys(betterTailwindcss.rules)) }],
      files: ["**/*.{astro,ts}"],
      plugins: { "better-tailwindcss": { rules: betterTailwindcss.rules } },
      rules: {
        "better-tailwindcss/enforce-consistent-class-order": ["error", { order: "strict" }],
        "better-tailwindcss/enforce-consistent-line-wrapping": [
          "error",
          { printWidth: classWidth },
        ],
        // Tailwind の既定の色は、src/styles/global.css で消してあり no-unknown-classes が止めるが、bg-[#fff] や shadow-[0_0_4px_red] のように値に直接書いた色は止めないため。
        // 色の 2 つの pattern は、最後の否定先読みで、[&_mark]:bg-hover のように条件に書いた要素名や id を除く
        "better-tailwindcss/no-restricted-classes": [
          "error",
          {
            restrict: [
              {
                message: "色の値を直接書かず、src/styles/global.css で決めた色の名前で書く",
                pattern: String.raw`(?i:(?<!url\()(?<!')#[\da-f]{3,8}(?![\da-z-])|(?<![\da-z-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark)\()(?!.*\][^\[]*:)`,
              },
              // Tailwind が色とみなす名前を並べる。決めた色と一緒に使う transparent と currentcolor は除く
              // https://github.com/tailwindlabs/tailwindcss/blob/v4.3.5/packages/tailwindcss/src/utils/is-color.ts#L3-L196
              {
                message: "CSS の色の名前を直接書かず、src/styles/global.css で決めた色の名前で書く",
                pattern: String.raw`(?i:(?<![\da-z.#=&'-])(?:accentcolor|accentcolortext|activetext|aliceblue|antiquewhite|aqua|aquamarine|azure|beige|bisque|black|blanchedalmond|blue|blueviolet|brown|burlywood|buttonborder|buttonface|buttontext|cadetblue|canvas|canvastext|chartreuse|chocolate|coral|cornflowerblue|cornsilk|crimson|cyan|darkblue|darkcyan|darkgoldenrod|darkgray|darkgreen|darkgrey|darkkhaki|darkmagenta|darkolivegreen|darkorange|darkorchid|darkred|darksalmon|darkseagreen|darkslateblue|darkslategray|darkslategrey|darkturquoise|darkviolet|deeppink|deepskyblue|dimgray|dimgrey|dodgerblue|field|fieldtext|firebrick|floralwhite|forestgreen|fuchsia|gainsboro|ghostwhite|gold|goldenrod|gray|graytext|green|greenyellow|grey|highlight|highlighttext|honeydew|hotpink|indianred|indigo|ivory|khaki|lavender|lavenderblush|lawngreen|lemonchiffon|lightblue|lightcoral|lightcyan|lightgoldenrodyellow|lightgray|lightgreen|lightgrey|lightpink|lightsalmon|lightseagreen|lightskyblue|lightslategray|lightslategrey|lightsteelblue|lightyellow|lime|limegreen|linen|linktext|magenta|mark|marktext|maroon|mediumaquamarine|mediumblue|mediumorchid|mediumpurple|mediumseagreen|mediumslateblue|mediumspringgreen|mediumturquoise|mediumvioletred|midnightblue|mintcream|mistyrose|moccasin|navajowhite|navy|oldlace|olive|olivedrab|orange|orangered|orchid|palegoldenrod|palegreen|paleturquoise|palevioletred|papayawhip|peachpuff|peru|pink|plum|powderblue|purple|rebeccapurple|red|rosybrown|royalblue|saddlebrown|salmon|sandybrown|seagreen|seashell|selecteditem|selecteditemtext|sienna|silver|skyblue|slateblue|slategray|slategrey|snow|springgreen|steelblue|tan|teal|thistle|tomato|turquoise|violet|visitedtext|wheat|white|whitesmoke|yellow|yellowgreen)(?![\da-z.('=-]))(?!.*\][^\[]*:)`,
              },
              // 既定のサイズも global.css で消してあるが、値に直接書いたサイズと、プラグインが独自のサイズを決める prose-lg などは、no-unknown-classes が止めないため。
              // クラスの text- に続く [ と ( のうち、Tailwind が色として扱う color: と変数は除く
              // https://github.com/tailwindlabs/tailwindcss/blob/v4.3.5/packages/tailwindcss/src/utilities.ts#L5290-L5335
              {
                message:
                  "文字サイズの値を直接書かず、src/styles/global.css で決めたサイズの名前で書く",
                pattern: String.raw`(?:^|[!:])(?:text-(?:\[(?!color:|var\()|\((?!color:|--))|\[font(?:-size)?:|prose-(?:sm|base|lg|xl|2xl)(?!-))`,
              },
              // 枠の太さとすき間は、outline-2 のように Tailwind の数字のクラスでも書けて、no-unknown-classes が止めないため
              {
                message:
                  "フォーカスの枠の太さとすき間を直接書かず、src/styles/global.css で決めた名前で書く",
                pattern: String.raw`(?:^|[!:])-?outline(?:!?$|-(?:offset-)?(?:\d|\[|\())`,
              },
              // 長さを p-[13px] のように直接書いたクラスは、no-unknown-classes が止めないため。画面の大きさで決まる dvh や % と、変数だけの calc() は除く。
              // 最後の否定先読みで、min-[600px]:p-4 のように条件に書いた長さを除く
              {
                message:
                  "余白や大きさなどの長さを直接書かず、src/styles/global.css で決めた名前で書く",
                pattern: String.raw`(?:^|[!:])(?!-?(?:text|outline(?:-offset)?)-\[)(?:-?[a-z][a-z-]*-)?\[[^\]]*\d(?i:px|r?em|r?lh|r?ch|r?ex|r?cap|r?ic|cm|mm|in|pt|pc|q)(?![\da-z-])(?!.*\][^\[]*:)`,
              },
            ],
          },
        ],
        // 複数行に分けたクラスの改行を、不要な空白と報告させないため
        // https://github.com/schoero/eslint-plugin-better-tailwindcss/blob/v4.11.0/docs/rules/no-unnecessary-whitespace.md?plain=1#L12
        "better-tailwindcss/no-unnecessary-whitespace": ["error", { allowMultiline: true }],
      },
      settings: {
        "better-tailwindcss": {
          // 変えるときは、.oxfmtrc.jsonc の stylesheet も合わせる
          entryPoint: "src/styles/global.css",
          // 指定しないと、h-[14px] を h-3.5 のように px から目盛りの値へ置き換えないため
          // https://github.com/schoero/eslint-plugin-better-tailwindcss/blob/v4.11.0/docs/rules/enforce-canonical-classes.md?plain=1#L33
          rootFontSize: browserFontSize,
          // 既定では変数のオブジェクトの値を検査しないため、src/styles/ で styles のオブジェクトにまとめたクラスも検査させる
          // https://github.com/schoero/eslint-plugin-better-tailwindcss/blob/v4.11.0/docs/configuration/advanced.md?plain=1#L169-L171
          selectors: {
            extends: [{ kind: "variable", match: [{ type: "objectValues" }], name: "^styles?$" }],
          },
        },
      },
    },
    {
      // テンプレートと <style> は、oxlint が読まないため、ESLint で検査する
      // https://github.com/oxc-project/oxc/blob/oxlint_v1.96.0/crates/oxc_linter/src/loader/partial_loader/astro.rs#L23-L32
      // アクセシビリティの規則は、プラグインが eslint-plugin-jsx-a11y-x を読み込んで動かすため、依存から外さない
      // https://github.com/ota-meshi/eslint-plugin-astro/blob/v3.2.3/src/a11y/load.ts#L54-L73
      extends: [{ rules: allRules("astro", Object.keys(astroRules)) }],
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
        // .astro のクラスは oxfmt が Tailwind の公式の順に並べ、この規則にも並べさせると直し合いになるため
        "better-tailwindcss/enforce-consistent-class-order": "off",
        // 引用符のすぐ内側でも改行する書き方を求め、"" のなかで条件ごとに改行したクラスを、すべて書き直させるため
        // https://github.com/schoero/eslint-plugin-better-tailwindcss/blob/v4.12.0/docs/rules/enforce-consistent-line-wrapping.md?plain=1#L178-L185
        "better-tailwindcss/enforce-consistent-line-wrapping": "off",
        "no-restricted-syntax": [
          "error",
          {
            message:
              "クラスを変数に書かず、テンプレートの class か class:list に直接書く。複数の部品で使うクラスだけを、src/styles/ の .ts に書いて読み込む",
            selector: "VariableDeclarator[id.name=/^(?:classes|classNames?|styles?)$/]",
          },
          // Tailwind のプラグインは、この書き方の属性を読まず、クラスを検査しないため
          // https://github.com/schoero/eslint-plugin-better-tailwindcss/blob/v4.12.0/src/parsers/jsx.ts#L163-L165
          {
            message: 'クラスを、{} で囲まないテンプレート文字列で書かず、"" で囲む',
            selector:
              'AstroTemplateLiteralAttribute:matches([name.name="class"], [name.namespace.name="class"][name.name.name="list"])',
          },
          // 引用符のないキーも、Tailwind のプラグインが読まないため。引用符で囲んでも、要らなければ oxfmt が外すので、&& で書かせる
          {
            message:
              'class:list のオブジェクトに、引用符で囲まないキーを書かない。{ flex: 条件 } は、条件 && "flex" と書く',
            selector:
              '[name.namespace.name="class"][name.name.name="list"] Property[computed=false] > Identifier.key',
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
      // 自分で書いた CSS には、すべての規則をかける
      extends: [{ rules: allRules("css", Object.keys(css.rules)) }],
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
