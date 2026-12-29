import type { Theme } from "@/components/theme/saved-theme.ts";

// 保存した配色を当てる。src/components/theme/script.astro がこの関数だけを文字列にして埋め込むため、関数の外の変数や import した値は使わず、引数で受け取る
export const restoreTheme = (storageKey: string, dark: Theme, light: Theme): void => {
  const root = document.documentElement,
    stored = localStorage.getItem(storageKey);

  if (stored === dark.stored || stored === light.stored) {
    root.classList.toggle(dark.className, stored === dark.stored);
    root.classList.toggle(light.className, stored === light.stored);
  }
};
