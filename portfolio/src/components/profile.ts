for (const drawer of document.querySelectorAll<HTMLElement>("[data-drawer]")) {
  // ドロワーとその祖先を除く、body のなかの要素
  const behind = document.querySelectorAll(
      ":is(body, body :has([data-drawer])) > :not([data-drawer], :has([data-drawer]))",
    ),
    blockBehind = (blocked: boolean): void => {
      for (const element of behind) {
        element.toggleAttribute("inert", blocked);
      }
    },
    closeButton = drawer.querySelector("[autofocus]"),
    openButtons = document.querySelectorAll(
      `[popovertarget="${drawer.id}"]:not([popovertargetaction])`,
    );

  for (const openButton of openButtons) {
    // ポップオーバーは、背景を暗くしても後ろを操作できるため、開いているあいだは後ろを止める。
    // 開いたあとの toggle で止めると、別のタスクで送られるまでに押した後ろのボタンが動くため、既定の動作を止めてここで開き、すぐに止める
    openButton.addEventListener("click", (clicked): void => {
      clicked.preventDefault();
      drawer.showPopover();
      // WebKit の autofocus は、開く前の見た目で閉じるボタンを隠れていると見なして移さないため、開いてから移す
      // https://github.com/WebKit/WebKit/blob/1470acfb28069bb6430fe3fe6f6de0b9778d62cf/Source/WebCore/dom/Element.cpp#L995-L1009
      if (closeButton instanceof HTMLElement) {
        closeButton.focus();
      }
      blockBehind(true);
    });
  }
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
