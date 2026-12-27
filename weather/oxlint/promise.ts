import type { OxlintConfig } from "oxlint";

export const promiseConfig: OxlintConfig = {
  rules: {
    "promise/always-return": ["error", { ignoreAssignmentVariable: [] }],
    "promise/no-callback-in-promise": ["error", { timeoutsErr: true }],
    "promise/param-names": ["error", { rejectPattern: "^reject$", resolvePattern: "^resolve$" }],
    "promise/prefer-await-to-then": ["error", { strict: true }],
  },
};
