// 記事のツリーの開け閉めを、同じタブで移った先のページに引き継ぐ。src/components/post-tree-script.astro がこの関数だけを文字列にして埋め込むため、関数の外の変数や import した値は使わない
export const keepPostTree = (): void => {
  const storageKey = "post-tree-open",
    // head で動くときは、まだツリーがないため、入るのを待つ。知らせは次の描画より前に届くため、既定の開け閉めでは表示されない
    // https://html.spec.whatwg.org/multipage/webappapis.html#event-loop-processing-model
    watcher = new MutationObserver((): void => {
      const tree = document.querySelector("[data-post-tree]");

      if (tree instanceof HTMLDetailsElement) {
        const opensByDefault = tree.open,
          // 戻る・進むで来たときは、閉じたことを引き継がず、はじめから開いておくページなら開く
          restore = (isTraversal: boolean): void => {
            tree.open =
              (isTraversal && opensByDefault) ||
              (!isTraversal &&
                (sessionStorage.getItem(storageKey) ?? String(opensByDefault)) === "true");
            // 閉じているときも残すと、はじめは閉じておくページを見ただけで、はじめから開いておくページまで閉じてしまうため、開いているときだけ残す
            if (tree.open) {
              sessionStorage.setItem(storageKey, "true");
            }
          };

        watcher.disconnect();
        restore(
          performance
            .getEntriesByType("navigation")
            .some(
              (entry): boolean =>
                entry instanceof PerformanceNavigationTiming && entry.type === "back_forward",
            ),
        );
        tree.addEventListener("toggle", (): void => {
          sessionStorage.setItem(storageKey, String(tree.open));
        });
        // 戻る・進むでは、ブラウザが離れたときのままのページを出し、script を動かし直さないことがあるため、ここでも合わせる
        // https://web.dev/articles/bfcache
        globalThis.addEventListener("pageshow", (shown): void => {
          if (shown.persisted) {
            restore(true);
          }
        });
      }
    });

  watcher.observe(document, { childList: true, subtree: true });
};
