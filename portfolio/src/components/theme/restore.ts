// 保存した配色を当てる。src/components/theme/script.astro がこの関数だけを文字列にして埋め込むため、関数の外の変数や import した値は使わず、引数で受け取る
export const restoreTheme = (
  storageKey: string,
  values: Readonly<Record<string, string>>,
): void => {
  const stored = localStorage.getItem(storageKey);
  for (const [theme, value] of Object.entries(values)) {
    document.documentElement.classList.toggle(theme, stored === value);
  }
};
