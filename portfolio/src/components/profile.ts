const drawer = document.querySelector("[data-drawer]");

if (drawer instanceof HTMLElement) {
  // ドロワーとその祖先を除く、body のなかの要素をすべて止めるか、元に戻す
  const blockBehind = (blocked: boolean): void => {
    for (const behind of document.querySelectorAll(
      ":is(body, body :has([data-drawer])) > :not([data-drawer], :has([data-drawer]))",
    )) {
      behind.toggleAttribute("inert", blocked);
    }
  };

  // ポップオーバーは、背景を暗くしても後ろを操作できるため、開いているあいだは後ろを止める
  drawer.addEventListener("toggle", (toggled): void => {
    if (toggled.newState === "open") {
      blockBehind(true);
    }
  });
  // ブラウザは、閉じたあとの toggle を送る前に、開くボタンへフォーカスを戻す。止めたままのボタンには戻せないため、閉じる前の beforetoggle で元に戻す
  // https://html.spec.whatwg.org/multipage/popover.html#hide-popover-algorithm
  drawer.addEventListener("beforetoggle", (toggled): void => {
    if (toggled.newState === "closed") {
      blockBehind(false);
    }
  });
  // 開いたドロワーは最上位のレイヤーに残り、サイドバーの見た目に戻らないため、画面が md 以上に広がったら閉じる。
  // ブレークポイントの md（src/styles/global.css の --breakpoint-md）を変えるときは、ここの幅も合わせる
  globalThis.matchMedia("(width >= 48rem)").addEventListener("change", (changed): void => {
    if (changed.matches && drawer.matches(":popover-open")) {
      drawer.hidePopover();
    }
  });
}
