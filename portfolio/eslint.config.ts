import css from "@eslint/css";
import type { Config } from "eslint/config";
import { defineConfig } from "eslint/config";

// 対象のブラウザがそろって対応している機能だけを許す。.browserslistrc の年を変えるときは、ここも同じ年に合わせる
const baselineYear = 2025,
  config: Config[] = defineConfig({
    files: ["**/*.css"],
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
          allowSelectors: ["open"],
          available: baselineYear,
        },
      ],
    },
  });

export default config;
