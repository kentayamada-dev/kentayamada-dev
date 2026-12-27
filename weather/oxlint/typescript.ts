import type { OxlintConfig } from "oxlint";

export const typescriptConfig: OxlintConfig = {
  rules: {
    "typescript/ban-ts-comment": ["error", { "ts-check": true, "ts-expect-error": true }],
    "typescript/consistent-type-assertions": ["error", { assertionStyle: "never" }],
    "typescript/explicit-function-return-type": [
      "error",
      {
        allowDirectConstAssertionInArrowFunctions: false,
        allowHigherOrderFunctions: false,
        allowTypedFunctionExpressions: false,
      },
    ],
    "typescript/explicit-module-boundary-types": [
      "error",
      {
        allowDirectConstAssertionInArrowFunctions: false,
        allowHigherOrderFunctions: false,
        allowTypedFunctionExpressions: false,
      },
    ],
    "typescript/no-base-to-string": ["error", { checkUnknown: true, ignoredTypeNames: [] }],
    "typescript/no-floating-promises": ["error", { checkThenables: true, ignoreVoid: false }],
    // 型引数の void を Promise にだけ許す。explicit-function-return-type が async 関数にも戻り値の型を求め、Promise<void> と書くことになるため
    "typescript/no-invalid-void-type": ["error", { allowInGenericTypeArguments: ["Promise"] }],
    "typescript/no-meaningless-void-operator": ["error", { checkNever: true }],
    "typescript/no-misused-promises": ["error", { checksConditionals: { flagUnions: "all" } }],
    "typescript/no-namespace": ["error", { allowDefinitionFiles: false }],
    "typescript/no-this-alias": ["error", { allowDestructuring: false }],
    "typescript/no-unnecessary-boolean-literal-compare": [
      "error",
      {
        allowComparingNullableBooleansToFalse: false,
        allowComparingNullableBooleansToTrue: false,
      },
    ],
    "typescript/no-unnecessary-condition": ["error", { checkTypePredicates: true }],
    "typescript/no-unnecessary-type-assertion": ["error", { checkLiteralConstAssertions: true }],
    "typescript/only-throw-error": [
      "error",
      { allowRethrowing: false, allowThrowingAny: false, allowThrowingUnknown: false },
    ],
    "typescript/prefer-nullish-coalescing": ["error", { ignoreConditionalTests: false }],
    "typescript/promise-function-async": ["error", { allowAny: false }],
    "typescript/require-array-sort-compare": ["error", { ignoreStringArrays: false }],
    "typescript/restrict-plus-operands": [
      "error",
      {
        allowAny: false,
        allowBoolean: false,
        allowNullish: false,
        allowNumberAndString: false,
        allowRegExp: false,
      },
    ],
    "typescript/restrict-template-expressions": [
      "error",
      {
        allow: [],
        allowAny: false,
        allowBoolean: false,
        allowNullish: false,
        allowNumber: false,
        allowRegExp: false,
      },
    ],
    "typescript/strict-boolean-expressions": [
      "error",
      { allowNullableObject: false, allowNumber: false, allowString: false },
    ],
    "typescript/switch-exhaustiveness-check": [
      "error",
      { allowDefaultCaseForExhaustiveSwitch: false, requireDefaultForNonUnion: true },
    ],
    "typescript/triple-slash-reference": ["error", { lib: "never", types: "never" }],
  },
};
