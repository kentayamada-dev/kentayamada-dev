interface Section {
  readonly heading: HTMLElement;
  readonly link: HTMLAnchorElement;
}

for (const toc of document.querySelectorAll("[data-toc]")) {
  const far = "1000000px",
    // ちょうど 1 にすると、小数の誤差で届かないことがあるため、わずかに小さくする
    full = 0.9999,
    last = -1,
    // リンクで移ったときに止まる位置を越えた見出しと、終わりまで見えた body
    reached = new Set<Element>(),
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
    // 目次を出さない幅では、見出しの位置を調べる計算をさせないよう、目次を出す幅になってから見張り始める。
    // ブレークポイントの xl（src/styles/global.css の --breakpoint-xl）を変えるときは、ここの幅も合わせる
    tocShown = globalThis.matchMedia("(width >= 80rem)"),
    // リンクで移ったときに止まる位置を、最後に越えた見出しを返す
    trackedSection = (): Section | undefined => {
      const passed = sections.filter((section): boolean => reached.has(section.heading));
      // ページの終わりに近い見出しは、下までスクロールしても止まる位置に届かないため、リンクで選んだ見出しか、最後の見出しにする
      if (reached.has(document.body) && globalThis.scrollY > start) {
        return (
          sections.find(
            (section): boolean =>
              section.link.hash === globalThis.location.hash && !passed.includes(section),
          ) ?? sections.at(last)
        );
      }
      return passed.at(last);
    },
    update = (): void => {
      const current = trackedSection();
      for (const section of sections) {
        if (section === current) {
          section.link.setAttribute("aria-current", "location");
        } else {
          section.link.removeAttribute("aria-current");
        }
      }
    },
    // スクロールのたびに位置を読むと、いまの見出しが変わらなくても計算が走るため、境目を越えたときだけブラウザに知らせてもらう
    // https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API
    watch = (): void => {
      // 見出しによって scroll-margin を変えるときは、見張る範囲も見出しごとに分ける
      const stopAt = Math.max(
        start,
        ...sections.map((section): number =>
          Number(getComputedStyle(section.heading).scrollMarginTop.replace("px", "")),
        ),
      );
      for (const watched of [
        {
          // 止まる位置から下をすべて範囲にし、範囲から上にはみ出した見出しを、越えたものとする。
          // 下を画面の端までにすると、画面の下から上へ一度に飛び越した見出しが、範囲の外のままで知らされない
          isReached: (ratio: number): boolean => ratio < full,
          rootMargin: `-${String(stopAt + slack)}px 0px ${far} 0px`,
          targets: sections.map((section): HTMLElement => section.heading),
        },
        {
          isReached: (ratio: number): boolean => ratio >= full,
          rootMargin: `${far} 0px ${String(slack)}px 0px`,
          targets: [document.body],
        },
      ]) {
        const observer = new IntersectionObserver(
          (entries): void => {
            for (const entry of entries) {
              if (watched.isReached(entry.intersectionRatio)) {
                reached.add(entry.target);
              } else {
                reached.delete(entry.target);
              }
            }
            update();
          },
          { rootMargin: watched.rootMargin, threshold: full },
        );
        for (const target of watched.targets) {
          observer.observe(target);
        }
      }
    };

  // WebKit は、スタイルシートの読み込みを待たずにモジュールを動かすことがあり、見出しの scroll-margin を正しく読めないため、load まで待つ
  // https://github.com/WebKit/WebKit/blob/956ade84f0fac485d2ba4d8b60431796b05c59bc/Source/WebCore/html/parser/HTMLScriptRunner.cpp#L194-L210
  globalThis.addEventListener(
    "load",
    (): void => {
      if (tocShown.matches) {
        watch();
      } else {
        tocShown.addEventListener("change", watch, { once: true });
      }
    },
    { once: true },
  );
  // ページの終わりでほかの見出しを選んでも、スクロールの位置が変わらず、境目を越えないことがあるため、hashchange でも更新する
  globalThis.addEventListener("hashchange", update);
}
