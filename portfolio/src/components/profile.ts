// 開いたドロワーは最上位のレイヤーに残り、サイドバーの見た目に戻らないため、画面が md 以上に広がったら閉じる。
// ブレークポイントの md（src/styles/global.css の --breakpoint-md）を変えるときは、ここの幅も合わせる
globalThis.matchMedia("(width >= 48rem)").addEventListener("change", (changed): void => {
  const drawer = document.querySelector("[data-drawer]");
  if (changed.matches && drawer instanceof HTMLElement && drawer.matches(":popover-open")) {
    drawer.hidePopover();
  }
});
