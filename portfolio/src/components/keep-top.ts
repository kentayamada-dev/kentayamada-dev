// アプリ内ブラウザが、ツールバーの分だけ上にずらしたまま残したページを、いちばん上に戻す。src/components/keep-top-script.astro がこの関数だけを文字列にして埋め込むため、関数の外の変数や import した値は使わない
export const keepTop = (): void => {
  const controller = new AbortController(),
    options = { passive: true, signal: controller.signal },
    stop = (): void => {
      controller.abort();
    },
    top = 0;
  let height = globalThis.innerHeight;

  for (const type of ["keydown", "pointerdown", "wheel"]) {
    globalThis.addEventListener(type, stop, options);
  }
  globalThis.addEventListener(
    "scroll",
    (): void => {
      if (globalThis.scrollY > top) {
        stop();
      }
    },
    options,
  );
  // ツールバーの分だけ画面が低くなったことは、ずれたことを知らせる scroll より先に届く。最初に描くのと重なると、window の resize は届かないため、visualViewport で受け取る
  // https://html.spec.whatwg.org/multipage/webappapis.html#update-the-rendering
  globalThis.visualViewport?.addEventListener(
    "resize",
    (): void => {
      const shrunk = height - globalThis.innerHeight;
      height = globalThis.innerHeight;
      // 再読み込みや見出しへのリンクで、途中の位置から表示したときに戻さないよう、低くなった分より大きく動いていれば、ずれとみなさない
      if (globalThis.scrollY > top && globalThis.scrollY <= shrunk) {
        globalThis.scrollTo({ top });
      }
    },
    options,
  );
};
