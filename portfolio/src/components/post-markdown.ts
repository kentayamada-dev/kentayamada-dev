for (const root of document.querySelectorAll<HTMLElement>("[data-copy]")) {
  const button = root.querySelector("button"),
    message = root.querySelector("[role=status]");
  if (button instanceof HTMLElement && message instanceof HTMLElement) {
    // コピーしたことを見せておく長さ（ミリ秒）
    const period = 2000,
      reset = (): void => {
        root.toggleAttribute("data-copied", false);
        message.textContent = "";
      },
      write = async (): Promise<void> => {
        // ブラウザが許可しないと拒否されるため、拒否も結果として受け取り、コピーできたときだけ表示を変える
        const [writing] = await Promise.allSettled([
          navigator.clipboard.writeText(root.dataset["copy"] ?? ""),
        ]);
        if (writing.status === "fulfilled") {
          root.toggleAttribute("data-copied", true);
          message.textContent = root.dataset["copyDone"] ?? "";
          setTimeout(reset, period);
        }
      };
    // 失敗は write のなかで受け取っており、addEventListener が Promise を待たなくてもよいため
    // oxlint-disable-next-line typescript/no-misused-promises, typescript/strict-void-return
    button.addEventListener("click", write);
  }
}
