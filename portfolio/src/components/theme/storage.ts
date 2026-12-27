// 配色の名前と、選んだときに保存する値。名前は html に付けるクラスにもなるため、変えるときは src/styles/global.css の dark の variant も合わせる
export const themeStorageKey = "theme-dark",
  themeValues = { dark: "true", light: "false" } as const;

export type ThemeChoice = keyof typeof themeValues | "system";
