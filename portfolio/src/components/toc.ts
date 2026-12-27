interface Section {
  readonly heading: HTMLElement;
  readonly link: HTMLAnchorElement;
}

for (const toc of document.querySelectorAll("[data-toc]")) {
  const last = -1,
    sections = [...toc.querySelectorAll<HTMLAnchorElement>("a")].flatMap((link): Section[] => {
      const fragment = decodeURIComponent(link.hash.slice("#".length)),
        heading = document.querySelector(`#${CSS.escape(fragment)}`);
      if (heading instanceof HTMLElement) {
        return [{ heading, link }];
      }
      return [];
    }),
    // 拡大した画面などでは位置が小数になり、リンクで移った見出しがちょうどの位置に来ないため、1px のずれを許す
    slack = 1,
    start = 0,
    // 見出しの位置を調べると、ブラウザがレイアウトをその場で計算し、読み込みが遅くなるため、目次を出す幅のときだけ調べる。
    // ブレークポイントの xl（src/styles/global.css の --breakpoint-xl）を変えるときは、ここの幅も合わせる
    tocShown = globalThis.matchMedia("(width >= 80rem)"),
    // リンクで移ったときに止まる位置を、最後に越えた見出しを返す
    trackedSection = (): Section | undefined => {
      const bottom = globalThis.scrollY + globalThis.innerHeight,
        passed = sections.filter(
          (section): boolean =>
            section.heading.getBoundingClientRect().top <=
            Number(getComputedStyle(section.heading).scrollMarginTop.replace("px", "")) + slack,
        ),
        selected = sections.find(
          (section): boolean =>
            section.link.hash === globalThis.location.hash && !passed.includes(section),
        );
      if (bottom < document.documentElement.scrollHeight - slack) {
        return passed.at(last);
      }
      // ページの終わりに近い見出しは、下までスクロールしても止まる位置に届かないため、リンクで選んだ見出しか、最後の見出しにする
      if (globalThis.scrollY > start) {
        return selected ?? sections.at(last);
      }
      // スクロールしないページでは、開いただけで終わりまで見えているため、リンクで選ぶまでは最後の見出しにしない
      return selected ?? passed.at(last);
    },
    update = (): void => {
      if (!tocShown.matches) {
        return;
      }
      const current = trackedSection();
      for (const section of sections) {
        if (section === current) {
          section.link.setAttribute("aria-current", "location");
        } else {
          section.link.removeAttribute("aria-current");
        }
      }
    };

  update();
  // ページの終わりや、スクロールしないページでほかの見出しを選んでも、スクロールの位置が変わらず scroll が送られないことがあるため、hashchange でも更新する
  for (const type of ["hashchange", "resize", "scroll"]) {
    globalThis.addEventListener(type, update);
  }
}
