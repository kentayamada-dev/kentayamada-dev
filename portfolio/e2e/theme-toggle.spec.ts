import { expect, test } from "@playwright/test";

// ダークの bg-black の計算値。ライトの bg-zinc-50 は oklch() で返るので、ダークかどうかをこの値で見分ける。
// 背景は html に付けるので、html を指す getByRole("document") で見る（Playwright は html の暗黙のロールを document にする）
// https://github.com/microsoft/playwright/blob/v1.65.2/packages/injected/src/roleUtils.ts#L122
const black = "rgb(0, 0, 0)",
  readBeforeBody = (): boolean => Reflect.get(globalThis, "beforeBody") === true,
  // ページの html に初めてクラスが付いた時点で、body がまだないかを記録する。
  // ページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
  recordBeforeBody = (): void => {
    const { MutationObserver: Observer, document: doc } = globalThis;
    let done = false;
    new Observer((records): void => {
      if (!done && records.some((record): boolean => record.target === doc.documentElement)) {
        done = true;
        Reflect.set(globalThis, "beforeBody", !doc.contains(doc.body));
      }
    }).observe(doc, { attributeFilter: ["class"], subtree: true });
  };

test.describe("配色の切り替え（OS はライト）", { tag: "@theme" }, (): void => {
  test.use({ colorScheme: "light" });

  test("キーボードの Tab でボタンに移り、Enter でダークにできる", async ({
    page,
  }): Promise<void> => {
    await page.goto("/ja/");
    const root = page.getByRole("document"),
      toggle = page.getByRole("button", { name: "ダークモード" });

    await expect.soft(toggle).toHaveAttribute("aria-pressed", "false");
    await expect.soft(root).not.toHaveCSS("background-color", black);

    await page.keyboard.press("Tab");

    await expect.soft(toggle).toBeFocused();

    await page.keyboard.press("Enter");

    await expect.soft(toggle).toHaveAttribute("aria-pressed", "true");
    await expect.soft(root).toHaveCSS("background-color", black);
  });

  test("キーボードの Space でもダークにできる", async ({ page }): Promise<void> => {
    await page.goto("/ja/");
    const root = page.getByRole("document"),
      toggle = page.getByRole("button", { name: "ダークモード" });
    await page.keyboard.press("Tab");
    await page.keyboard.press("Space");

    await expect.soft(toggle).toHaveAttribute("aria-pressed", "true");
    await expect.soft(root).toHaveCSS("background-color", black);
  });

  test("選んだダークを次に開いたときも使う", async ({ page }): Promise<void> => {
    await page.goto("/ja/");
    const root = page.getByRole("document"),
      toggle = page.getByRole("button", { name: "ダークモード" });
    await toggle.click();

    await expect.soft(toggle).toHaveAttribute("aria-pressed", "true");

    await page.reload();

    await expect.soft(toggle).toHaveAttribute("aria-pressed", "true");
    await expect.soft(root).toHaveCSS("background-color", black);
  });
});

// 本文を読み込んでから配色を当てると、そのあいだ OS の配色で表示されるため、html にクラスが付いた時点で body がまだないことを見る。
// OS と違う配色を選んだときに当てる処理は、ダークとライトで別なので、両方の向きを見る
test.describe("選んだ配色が OS と違うとき", { tag: "@theme" }, (): void => {
  test.use({ colorScheme: "light" });

  test("選んだ配色を、開き直すと本文より先に当てる", async ({ page }): Promise<void> => {
    const toggle = page.getByRole("button", { name: "ダークモード" });
    await page.goto("/ja/");
    await toggle.click();
    await page.addInitScript(recordBeforeBody);
    await page.reload();

    expect.soft(await page.evaluate(readBeforeBody)).toBe(true);

    await page.emulateMedia({ colorScheme: "dark" });
    await toggle.click();
    await page.reload();

    expect.soft(await page.evaluate(readBeforeBody)).toBe(true);
  });
});

// 選んでいないあいだは表示が OS の設定に従うため、開いたまま OS の設定が変わったときを見る
test.describe("開いたまま OS の設定が変わったとき", { tag: "@theme" }, (): void => {
  test("ボタンの状態と切り替えが合う", async ({ page }): Promise<void> => {
    const root = page.getByRole("document"),
      toggle = page.getByRole("button", { name: "ダークモード" });
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/ja/");

    await expect.soft(toggle).toHaveAttribute("aria-pressed", "false");

    await page.emulateMedia({ colorScheme: "dark" });

    await expect.soft(root).toHaveCSS("background-color", black);
    await expect.soft(toggle).toHaveAttribute("aria-pressed", "true");

    await toggle.click();

    await expect.soft(root).not.toHaveCSS("background-color", black);
    await expect.soft(toggle).toHaveAttribute("aria-pressed", "false");
  });
});

test.describe("配色の切り替え（OS はダーク）", { tag: "@theme" }, (): void => {
  test.use({ colorScheme: "dark" });

  test("選んでいなければ OS の設定に従い、ボタンで選んだライトを次に開いたときも使う", async ({
    page,
  }): Promise<void> => {
    const root = page.getByRole("document"),
      toggle = page.getByRole("button", { name: "ダークモード" });
    await page.goto("/ja/");

    await expect.soft(toggle).toHaveAttribute("aria-pressed", "true");
    await expect.soft(root).toHaveCSS("background-color", black);

    await toggle.click();

    await expect.soft(toggle).toHaveAttribute("aria-pressed", "false");
    await expect.soft(root).not.toHaveCSS("background-color", black);

    await page.reload();

    await expect.soft(root).not.toHaveCSS("background-color", black);
  });
});
