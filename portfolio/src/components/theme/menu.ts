import { themeStorageKey, themeValues } from "@/components/theme/storage.ts";

// 保存した配色は src/components/theme/script.astro が当てるため、このメニューを使うページでは、それも head に置く
const choices = Object.entries(themeValues),
  items = document.querySelectorAll<HTMLElement>("[data-menu=theme] [role=menuitemradio]"),
  readChoice = (): string => {
    const stored = localStorage.getItem(themeStorageKey),
      [theme = "system"] = choices.find(([, value]): boolean => value === stored) ?? [];
    return theme;
  },
  root = document.documentElement,
  // システムを選んだら、クラスと保存した値を消し、src/styles/global.css の dark の variant に OS の設定を使わせる
  saveChoice = (choice?: string): void => {
    localStorage.removeItem(themeStorageKey);
    for (const [theme, value] of choices) {
      root.classList.toggle(theme, theme === choice);
      if (theme === choice) {
        localStorage.setItem(themeStorageKey, value);
      }
    }
  },
  updateChecks = (): void => {
    const choice = readChoice();
    for (const item of items) {
      item.ariaChecked = String(item.dataset["value"] === choice);
    }
  };

updateChecks();
for (const item of items) {
  item.addEventListener("click", (): void => {
    saveChoice(item.dataset["value"]);
    updateChecks();
  });
}
