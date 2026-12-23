import { themeStorageKey } from "@/components/theme/storage-key.ts";

// 保存した配色は src/components/theme/script.astro が当てるため、このメニューを使うページでは、それも head に置く。
// 保存する値を変えるときは src/components/theme/restore.ts も、クラス名の dark・light を変えるときはそれに加えて src/styles/global.css の dark の variant も合わせる
const items = document.querySelectorAll<HTMLElement>("[data-menu=theme] [role=menuitemradio]"),
  readChoice = (): string => {
    const stored = localStorage.getItem(themeStorageKey);
    if (stored === "true") {
      return "dark";
    }
    if (stored === "false") {
      return "light";
    }
    return "system";
  },
  root = document.documentElement,
  // システムを選んだら、クラスと保存した値を消し、src/styles/global.css の dark の variant に OS の設定を使わせる
  saveChoice = (choice?: string): void => {
    const isDark = choice === "dark",
      isLight = choice === "light";
    root.classList.toggle("dark", isDark);
    root.classList.toggle("light", isLight);
    if (isDark || isLight) {
      localStorage.setItem(themeStorageKey, String(isDark));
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
