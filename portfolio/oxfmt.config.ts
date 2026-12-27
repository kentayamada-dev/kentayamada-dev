import type { OxfmtConfig } from "oxfmt";

import { jsoncOverride } from "../.github/oxfmt/jsonc-override.mts";

const globalCss = "src/styles/global.css",
  lineWidth = 100,
  oxfmtConfig: OxfmtConfig = {
    // 既定では .astro を整形しない。整形に使う @astrojs/compiler-rs は oxfmt に含まれないため、devDependencies に入れている
    // https://github.com/oxc-project/oxc/blob/oxfmt_v0.79.0/apps/oxfmt/src-js/config.generated.ts#L96-L108
    astro: true,
    overrides: [jsoncOverride],
    // Tailwind のクラスを折り返す oxlint の規則に同じ幅を渡すため、既定に任せずに書く
    printWidth: lineWidth,
    sortImports: true,
    // 指定しないと、インストールした Tailwind の theme.css だけで順を決め、このプロジェクトの CSS で足したテーマや variant を並べる順に反映しないため
    // https://github.com/oxc-project/oxc/blob/oxfmt_v0.79.0/apps/oxfmt/src-js/config.generated.ts#L941-L947
    sortTailwindcss: { stylesheet: globalCss },
  };

export { globalCss, lineWidth };

export default oxfmtConfig;
