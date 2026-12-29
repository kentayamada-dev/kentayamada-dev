import { darkTheme, lightTheme, themeStorageKey } from "@/components/theme/saved-theme.ts";

// 保存した配色は src/components/theme/script.astro が当てるため、このメニューを使うページでは、それも head に置く
const items = document.querySelectorAll<HTMLElement>("[data-menu=theme] [role=menuitemradio]"),
  readChoice = (): string => {
    const stored = localStorage.getItem(themeStorageKey);
    if (stored === darkTheme.stored) {
      return "dark";
    }
    if (stored === lightTheme.stored) {
      return "light";
    }
    return "system";
  },
  root = document.documentElement,
  // システムを選んだら、クラスと保存した値を消し、src/styles/global.css の dark の variant に OS の設定を使わせる
  saveChoice = (choice?: string): void => {
    const isDark = choice === "dark",
      isLight = choice === "light";
    root.classList.toggle(darkTheme.className, isDark);
    root.classList.toggle(lightTheme.className, isLight);
    if (isDark) {
      localStorage.setItem(themeStorageKey, darkTheme.stored);
    } else if (isLight) {
      localStorage.setItem(themeStorageKey, lightTheme.stored);
    } else {
      localStorage.removeItem(themeStorageKey);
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
