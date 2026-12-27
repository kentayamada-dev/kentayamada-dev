import type { OxlintConfig } from "oxlint";

export const eslintConfig: OxlintConfig = {
  rules: {
    "eslint/accessor-pairs": ["error", { enforceForTSTypes: true, getWithoutSet: true }],
    "eslint/array-callback-return": ["error", { checkForEach: true }],
    "eslint/func-name-matching": [
      "error",
      { considerPropertyDescriptor: true, includeCommonJSModuleExports: true },
    ],
    "eslint/grouped-accessor-pairs": ["error", "getBeforeSet", { enforceForTSTypes: true }],
    "eslint/logical-assignment-operators": ["error", "always", { enforceForIfStatements: true }],
    "eslint/max-lines-per-function": ["error", { IIFEs: true }],
    "eslint/max-params": ["error", { countThis: "always" }],
    "eslint/no-cond-assign": ["error", "always"],
    "eslint/no-constant-condition": ["error", { checkLoops: "all" }],
    // 同じモジュールから型と値を別の文で import できるようにする。型を import type の文に分けるよう、import/consistent-type-specifier-style が求めるため
    "eslint/no-duplicate-imports": [
      "error",
      { allowSeparateTypeImports: true, includeExports: true },
    ],
    "eslint/no-else-return": ["error", { allowElseIf: false }],
    "eslint/no-extra-boolean-cast": ["error", { enforceForInnerExpressions: true }],
    "eslint/no-fallthrough": ["error", { reportUnusedFallthroughComment: true }],
    "eslint/no-implicit-coercion": ["error", { disallowTemplateShorthand: true }],
    "eslint/no-implicit-globals": ["error", { lexicalBindings: true }],
    "eslint/no-inner-declarations": ["error", "both", { blockScopedFunctions: "disallow" }],
    "eslint/no-irregular-whitespace": [
      "error",
      { skipJSXText: false, skipRegExps: false, skipStrings: false, skipTemplates: false },
    ],
    "eslint/no-magic-numbers": ["error", { detectObjects: true, enforceConst: true }],
    "eslint/no-param-reassign": ["error", { props: true }],
    "eslint/no-redeclare": ["error", { ignoreDeclarationMerge: false }],
    "eslint/no-return-assign": ["error", "always"],
    "eslint/no-sequences": ["error", { allowInParentheses: false }],
    "eslint/no-shadow": [
      "error",
      {
        builtinGlobals: true,
        hoist: "all",
        ignoreFunctionTypeParameterNameValueShadow: false,
        ignoreTypeValueShadow: false,
      },
    ],
    "eslint/no-undef": ["error", { typeof: true }],
    "eslint/no-underscore-dangle": [
      "error",
      {
        allowFunctionParams: false,
        allowInArrayDestructuring: false,
        allowInObjectDestructuring: false,
        enforceInClassFields: true,
        enforceInMethodNames: true,
      },
    ],
    "eslint/no-unmodified-loop-condition": ["error", { checkConditionalExpressions: true }],
    "eslint/no-unneeded-ternary": ["error", { defaultAssignment: false }],
    "eslint/no-unsafe-negation": ["error", { enforceForOrderingRelations: true }],
    "eslint/no-unsafe-optional-chaining": ["error", { disallowArithmeticOperators: true }],
    "eslint/no-unused-expressions": ["error", { enforceForJSX: true }],
    // 既定では、未使用の import の修正が提案にとどまり、--fix で消えないため、fix を指定する
    // https://oxc.rs/docs/guide/usage/linter/rules/eslint/no-unused-vars.html
    "eslint/no-unused-vars": [
      "error",
      { args: "all", fix: { imports: "safe-fix" }, reportVarsOnlyUsedAsTypes: true },
    ],
    "eslint/no-use-before-define": ["error", { ignoreTypeReferences: false }],
    "eslint/no-warning-comments": ["error", { location: "anywhere" }],
    "eslint/object-shorthand": ["error", "always", { avoidExplicitReturnArrows: true }],
    "eslint/prefer-arrow-callback": ["error", { allowUnboundThis: false }],
    "eslint/prefer-destructuring": [
      "error",
      { array: true, object: true },
      { enforceForDeclarationWithTypeAnnotation: true, enforceForRenamedProperties: true },
    ],
    "eslint/prefer-regex-literals": ["error", { disallowRedundantWrapping: true }],
    "eslint/preserve-caught-error": ["error", { requireCatchParameter: true }],
    "eslint/require-unicode-regexp": ["error", { requireFlag: "v" }],
    // 名前付き import のメンバーの順だけを検査させる。import 文の順は oxfmt の sortImports が並べるため
    "eslint/sort-imports": ["error", { ignoreDeclarationSort: true }],
    "eslint/use-isnan": ["error", { enforceForIndexOf: true }],
    "eslint/valid-typeof": ["error", { requireStringLiterals: true }],
  },
};
