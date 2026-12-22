// 保存した配色を当てる。src/components/theme/script.astro がこの関数だけを文字列にして埋め込むため、関数の外の変数や import した値は使わず、引数で受け取る。
// 保存する値を変えるときは src/components/theme/menu.astro の script も、クラス名を変えるときはそれに加えて src/styles/global.css の dark の variant も合わせる
export const restoreTheme = (storageKey: string): void => {
  const root = document.documentElement,
    stored = localStorage.getItem(storageKey);

  if (stored === "true" || stored === "false") {
    root.classList.toggle("dark", stored === "true");
    root.classList.toggle("light", stored === "false");
  }
};
