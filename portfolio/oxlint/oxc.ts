import type { OxlintConfig } from "oxlint";

export const oxcConfig: OxlintConfig = {
  rules: {
    // Promise を返す関数に async を求める typescript/promise-function-async と逆を求めるため
    "oxc/no-async-await": "off",
    "oxc/no-map-spread": ["error", { ignoreArgs: false, ignoreRereads: false }],
  },
};
