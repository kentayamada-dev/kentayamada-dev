import type { OxlintConfig } from "oxlint";

import { lineWidth } from "../oxfmt.config.ts";

export const tailwindConfig: OxlintConfig = {
  // クラスは、検査される変数や関数の引数に書く。oxlint は .astro のテンプレートを読まないので、class 属性に直接書いたクラスは検査されない
  // https://github.com/oxc-project/oxc/blob/oxlint_v1.94.0/crates/oxc_linter/src/loader/partial_loader/astro.rs#L23-L32
  // https://github.com/schoero/eslint-plugin-better-tailwindcss/blob/v4.11.0/src/options/default-options.ts
  jsPlugins: ["eslint-plugin-better-tailwindcss"],
  // プラグインの規則は、すべて並べる
  // https://github.com/schoero/eslint-plugin-better-tailwindcss/blob/v4.11.0/src/configs/config.ts#L38-L54
  rules: {
    "better-tailwindcss/enforce-canonical-classes": "error",
    "better-tailwindcss/enforce-consistent-class-order": ["error", { order: "strict" }],
    "better-tailwindcss/enforce-consistent-important-position": "error",
    // 指定しない printWidth の既定は、oxfmt が折り返す幅と違うため。
    // 字下げの幅を、oxfmt はルートの .editorconfig の indent_size から読むが、この規則は読まない。変えるときは、ここに indent を足して合わせる
    // https://github.com/schoero/eslint-plugin-better-tailwindcss/blob/v4.11.0/docs/rules/enforce-consistent-line-wrapping.md?plain=1#L9-L15
    // https://github.com/oxc-project/oxc/blob/oxfmt_v0.82.0/apps/oxfmt/src/core/config/editorconfig.rs#L116-L132
    "better-tailwindcss/enforce-consistent-line-wrapping": ["error", { printWidth: lineWidth }],
    "better-tailwindcss/enforce-consistent-variable-syntax": "error",
    "better-tailwindcss/enforce-consistent-variant-order": "error",
    "better-tailwindcss/enforce-logical-properties": "error",
    "better-tailwindcss/enforce-shorthand-classes": "error",
    "better-tailwindcss/no-concatenated-classes": "error",
    "better-tailwindcss/no-conflicting-classes": "error",
    "better-tailwindcss/no-deprecated-classes": "error",
    "better-tailwindcss/no-duplicate-classes": "error",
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
          // Tailwind が色として扱う color: と変数は、text- に続く [ と ( から除く
          // https://github.com/tailwindlabs/tailwindcss/blob/v4.3.5/packages/tailwindcss/src/utilities.ts#L5290-L5335
          {
            message: "文字サイズの値を直接書かず、src/styles/global.css で決めたサイズの名前で書く",
            pattern: String.raw`(?:^|[!:])(?:text-(?:\[(?!color:|var\()|\((?!color:|--))|\[font(?:-size)?:|prose-(?:sm|base|lg|xl|2xl)(?!-))`,
          },
        ],
      },
    ],
    "better-tailwindcss/no-unknown-classes": "error",
    // 折り返したクラスの改行を、不要な空白と報告させないため。クラスは enforce-consistent-line-wrapping が折り返す
    // https://github.com/schoero/eslint-plugin-better-tailwindcss/blob/v4.11.0/docs/rules/no-unnecessary-whitespace.md?plain=1#L12
    "better-tailwindcss/no-unnecessary-whitespace": ["error", { allowMultiline: true }],
  },
};
