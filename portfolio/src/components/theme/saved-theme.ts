export interface Theme {
  readonly className: string;
  readonly stored: string;
}

// クラス名を変えるときは、src/styles/global.css の dark の variant も合わせる
export const darkTheme: Theme = { className: "dark", stored: "true" },
  lightTheme: Theme = { className: "light", stored: "false" },
  themeStorageKey = "theme-dark";
