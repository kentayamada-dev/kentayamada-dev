import { darkTheme, lightTheme, themeStorageKey } from "@/components/theme/saved-theme.ts";

// ここで保存した配色を当てるのは、ページを読み終えたあとになる。それまで OS の配色で表示されないよう、このメニューを使うページでは、src/components/theme/script.astro も head に置く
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
  saveChoice = (choice?: string): void => {
    if (choice === "dark") {
      localStorage.setItem(themeStorageKey, darkTheme.stored);
    } else if (choice === "light") {
      localStorage.setItem(themeStorageKey, lightTheme.stored);
    } else {
      localStorage.removeItem(themeStorageKey);
    }
  },
  // システムを選んでいれば、どちらのクラスも外し、src/styles/global.css の dark の variant に OS の設定を使わせる
  showChoice = (): void => {
    const choice = readChoice();
    root.classList.toggle(darkTheme.className, choice === "dark");
    root.classList.toggle(lightTheme.className, choice === "light");
    for (const item of items) {
      item.ariaChecked = String(item.dataset["value"] === choice);
    }
  };

showChoice();
for (const item of items) {
  item.addEventListener("click", (): void => {
    saveChoice(item.dataset["value"]);
    showChoice();
  });
}
// 戻る・進むでは、ブラウザが離れたときのままのページを出し、script を動かし直さないことがあるため、ほかのページで選び直した配色にここで合わせる
// https://web.dev/articles/bfcache
globalThis.addEventListener("pageshow", (shown): void => {
  if (shown.persisted) {
    showChoice();
  }
});
