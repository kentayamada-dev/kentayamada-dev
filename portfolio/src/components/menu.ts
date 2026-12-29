// 読み上げとキーボードの操作は、WAI-ARIA の menu button の型に合わせる
// https://github.com/w3c/aria-practices/blob/457f47a33e274b84c9965cd79615975d4282438a/content/patterns/menu-button/menu-button-pattern.html#L39-L67
// Astro は、このファイルを読む script を、コンポーネントをいくつ置いてもページに 1 回だけ入れるため、ページにあるメニューをまとめて扱う
// https://github.com/withastro/docs/blob/ca1ae0c1883582b7e9bf99835b6e1871f44a37f9/src/content/docs/en/guides/client-side-scripts.mdx?plain=1#L47
for (const container of document.querySelectorAll("[data-menu]")) {
  const button = container.querySelector("[aria-haspopup=menu]"),
    first = 0,
    items = [...container.querySelectorAll<HTMLElement>("[role=menuitemradio]")],
    last = -1,
    menu = container.querySelector("[role=menu]"),
    step = 1;

  if (button instanceof HTMLElement && menu instanceof HTMLElement) {
    const focusItem = (index: number): void => {
        const item = items.at(index);
        if (item instanceof HTMLElement) {
          item.focus();
        }
      },
      hide = (): void => {
        menu.hidePopover();
        button.focus();
      },
      // 開いたメニューは最上位のレイヤーに出て、ページ全体を包むブロックを基準に置かれ、CSS のアンカー配置に対応していないブラウザも対象に含むため、ボタンの位置をページの座標で渡す。
      // ページは左から右に書く。ボタンが画面の右に寄っていてもはみ出さないよう、メニューの右端をボタンの右端にそろえ、ブロックの右端からの距離を渡す
      // https://github.com/w3c/csswg-drafts/blob/92c192800aaff9c463721970f360d6cdc0867b7e/css-position-4/Overview.bs#L206-L208
      // https://github.com/web-platform-dx/web-features/blob/v3.51.0/features/anchor-positioning.yml.dist#L4-L6
      place = (): void => {
        // 書いたあとに読むと、ブラウザがレイアウトをその場で計算し直すため、すべて読んでから書く
        // https://web.dev/articles/avoid-large-complex-layouts-and-layout-thrashing
        const box = button.getBoundingClientRect(),
          menuX = document.documentElement.clientWidth - box.right - globalThis.scrollX,
          menuY = box.bottom + globalThis.scrollY;
        menu.style.setProperty("--menu-x", `${String(menuX)}px`);
        menu.style.setProperty("--menu-y", `${String(menuY)}px`);
      };

    menu.addEventListener("beforetoggle", (toggled): void => {
      if (toggled.newState === "open") {
        place();
      }
    });
    globalThis.addEventListener("resize", (): void => {
      if (menu.matches(":popover-open")) {
        place();
      }
    });
    // ボタンの既定の開け閉めでは、項目に移せる toggle のイベントが、開いたあとの別のタスクで送られ、それまでに押したキーがボタンに届く。
    // そのため既定の動作を止めてここで開け閉めし、開いてすぐ最初の項目に移す
    // https://github.com/whatwg/html/blob/da2035843288f2058aadf19d7b9bba80e7bc2502/source#L94131-L94132
    button.addEventListener("click", (clicked): void => {
      clicked.preventDefault();
      if (menu.matches(":popover-open")) {
        hide();
      } else {
        menu.showPopover();
        focusItem(first);
      }
    });
    button.addEventListener("keydown", (pressed): void => {
      const opening = new Map([
        ["ArrowDown", first],
        ["ArrowUp", last],
      ]).get(pressed.key);
      if (typeof opening === "number") {
        pressed.preventDefault();
        menu.showPopover();
        focusItem(opening);
      }
    });
    for (const [index, item] of items.entries()) {
      item.addEventListener("click", (): void => {
        hide();
      });
      item.addEventListener("keydown", (pressed): void => {
        // 上下の矢印キーは、端の項目で反対の端に回る
        const next = new Map([
          ["ArrowDown", (index + step) % items.length],
          ["ArrowUp", index - step],
          ["End", last],
          ["Home", first],
        ]).get(pressed.key);
        if (typeof next === "number") {
          pressed.preventDefault();
          focusItem(next);
        }
        // リンクは Space では開かないため、WAI-ARIA の例に合わせて、リンクの項目は Space でも選べるようにする
        // https://github.com/w3c/aria-practices/blob/457f47a33e274b84c9965cd79615975d4282438a/content/patterns/menu-button/examples/js/menu-button-links.js#L252-L253
        if (pressed.key === " " && item instanceof HTMLAnchorElement) {
          pressed.preventDefault();
          item.click();
        }
        // Tab で閉じるときも、フォーカスをボタンに戻してから既定の動作に任せ、隠した項目ではなくボタンの次の要素に移らせる
        if (pressed.key === "Escape" || pressed.key === "Tab") {
          hide();
        }
      });
    }
  }
}
