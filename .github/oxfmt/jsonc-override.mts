// trailingComma の既定の all は JSONC にも末尾カンマを付け、VS Code がそれを警告するため、付けさせない
// https://code.visualstudio.com/docs/languages/json#_json-with-comments
export const jsoncOverride: { files: string[]; options: { trailingComma: "none" } } = {
  files: ["**/*.jsonc"],
  options: { trailingComma: "none" },
};
