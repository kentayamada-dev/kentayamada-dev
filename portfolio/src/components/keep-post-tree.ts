// 記事のツリーの開け閉めを、同じタブで移った先のページに引き継ぐ。src/components/post-tree.astro がこの関数だけを文字列にして埋め込むため、関数の外の変数や import した値は使わない
export const keepPostTree = (): void => {
  const storageKey = "post-tree-open",
    tree = document.querySelector("[data-post-tree]");

  if (tree instanceof HTMLDetailsElement) {
    tree.open = (sessionStorage.getItem(storageKey) ?? String(tree.open)) === "true";
    // 閉じているときも残すと、はじめは閉じておくページを見ただけで、はじめから開いておくページまで閉じてしまうため、開いているときだけ残す
    if (tree.open) {
      sessionStorage.setItem(storageKey, "true");
    }
    tree.addEventListener("toggle", (): void => {
      sessionStorage.setItem(storageKey, String(tree.open));
    });
    // 戻る・進むでは、ブラウザが離れたときのままのページを出し、script を動かし直さないことがあるため、ここでも合わせる
    // https://web.dev/articles/bfcache
    globalThis.addEventListener("pageshow", (shown): void => {
      if (shown.persisted) {
        tree.open = sessionStorage.getItem(storageKey) === "true";
      }
    });
  }
};
