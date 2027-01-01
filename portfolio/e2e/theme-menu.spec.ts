import type { BrowserContext, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

// ダークの背景の計算値。ダークかどうかを、この値で見分ける。src/styles/global.css の --color-page のダークの値を変えるときは、ここも合わせる。
// 背景は html に付けるので、html を指す getByRole("document") で見る（Playwright は html の暗黙のロールを document にする）
// https://github.com/microsoft/playwright/blob/v1.65.2/packages/injected/src/roleUtils.ts#L122
const darkBackground = "rgb(28, 28, 30)",
  // 開いたメニューはページの中身に重なり、見出しなどを押そうとしても覆われていることがあるため、メニューの外はページの左上の角を押す
  pageCorner = 0,
  pickTheme = async (page: Readonly<Pick<Page, "getByRole">>, theme: string): Promise<void> => {
    await page.getByRole("button", { name: "テーマ" }).click();
    await page.getByRole("menuitemradio", { name: theme }).click();
  },
  pickThemeElsewhere = async (
    context: Readonly<Pick<BrowserContext, "newPage">>,
    theme: string,
  ): Promise<void> => {
    const tab = await context.newPage();
    await tab.goto("/ja/blog/");
    await pickTheme(tab, theme);
  },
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
  },
  // ブラウザが離れたときのままのページ（bfcache）を出したときに届くイベントを送る。Playwright の Chromium は bfcache を使わず、page.goBack() では読み込み直すため
  // https://github.com/microsoft/playwright/blob/v1.66.1/packages/playwright-core/src/server/chromium/chromiumSwitches.ts#L72
  sendRestored = (): boolean => {
    const { PageTransitionEvent: Transition } = globalThis;
    return globalThis.dispatchEvent(new Transition("pageshow", { persisted: true }));
  };

test.describe("キーボードで選ぶ（OS はライト）", { tag: "@theme" }, (): void => {
  test.use({ colorScheme: "light" });

  test("キーの Enter で開き、下の矢印キーで移って選ぶ", async ({ page }): Promise<void> => {
    const button = page.getByRole("button", { name: "テーマ" });
    await page.goto("/ja/");
    await button.focus();
    await page.keyboard.press("Enter");

    await expect.soft(page.getByRole("menuitemradio", { name: "ライトテーマ" })).toBeFocused();

    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");

    await expect.soft(page.getByRole("document")).toHaveCSS("background-color", darkBackground);
    await expect.soft(page.getByRole("menu")).toBeHidden();
    await expect.soft(button).toBeFocused();
  });

  test("キーの Space でも開いて選べる", async ({ page }): Promise<void> => {
    await page.goto("/ja/");
    await page.getByRole("button", { name: "テーマ" }).focus();
    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Space");

    await expect.soft(page.getByRole("document")).toHaveCSS("background-color", darkBackground);
  });
});

test.describe("メニューのなかの移動", { tag: "@theme" }, (): void => {
  test("上の矢印キーで開き、端で反対の端に回る", async ({ page }): Promise<void> => {
    const light = page.getByRole("menuitemradio", { name: "ライトテーマ" }),
      system = page.getByRole("menuitemradio", { name: "システムテーマ" });
    await page.goto("/ja/");
    await page.getByRole("button", { name: "テーマ" }).focus();
    await page.keyboard.press("ArrowUp");

    await expect.soft(system).toBeFocused();

    await page.keyboard.press("ArrowDown");

    await expect.soft(light).toBeFocused();

    await page.keyboard.press("ArrowUp");

    await expect.soft(system).toBeFocused();
  });

  test("キーの Home と End で最初と最後に移る", async ({ page }): Promise<void> => {
    await page.goto("/ja/");
    await page.getByRole("button", { name: "テーマ" }).click();
    await page.keyboard.press("End");

    await expect.soft(page.getByRole("menuitemradio", { name: "システムテーマ" })).toBeFocused();

    await page.keyboard.press("Home");

    await expect.soft(page.getByRole("menuitemradio", { name: "ライトテーマ" })).toBeFocused();
  });
});

test.describe("選ばずに閉じる（OS はライト）", { tag: "@theme" }, (): void => {
  test.use({ colorScheme: "light" });

  test("下の矢印キーで開き、Escape で選ばずに閉じる", async ({ page }): Promise<void> => {
    const button = page.getByRole("button", { name: "テーマ" }),
      dark = page.getByRole("menuitemradio", { name: "ダークテーマ" });
    await page.goto("/ja/");
    await button.focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");

    await expect.soft(dark).toBeFocused();

    await page.keyboard.press("Escape");

    await expect.soft(page.getByRole("menu")).toBeHidden();
    await expect.soft(button).toBeFocused();
    await expect.soft(page.getByRole("document")).not.toHaveCSS("background-color", darkBackground);
  });

  test("キーの Tab で閉じて、ボタンの次の要素に移る", async ({ page }): Promise<void> => {
    await page.goto("/ja/");
    await page.getByRole("button", { name: "テーマ" }).click();
    await page.keyboard.press("Tab");

    await expect.soft(page.getByRole("menu")).toBeHidden();
    await expect.soft(page.getByRole("button", { name: "言語" })).toBeFocused();
  });

  test("メニューの外を押すと閉じる", async ({ page }): Promise<void> => {
    await page.goto("/ja/");
    await page.getByRole("button", { name: "テーマ" }).click();
    await page.mouse.click(pageCorner, pageCorner);

    await expect.soft(page.getByRole("menu")).toBeHidden();
  });
});

test.describe("選んだ配色を覚える（OS はライト）", { tag: "@theme" }, (): void => {
  test.use({ colorScheme: "light" });

  test("選んだダークを、次に開いたときも使う", async ({ page }): Promise<void> => {
    const button = page.getByRole("button", { name: "テーマ" }),
      checked = page.getByRole("menuitemradio", { checked: true });
    await page.goto("/ja/");
    await button.click();
    await page.getByRole("menuitemradio", { name: "ダークテーマ" }).click();
    await page.reload();

    await expect.soft(page.getByRole("document")).toHaveCSS("background-color", darkBackground);

    await button.click();

    await expect.soft(checked).toHaveAccessibleName("ダークテーマ");
  });

  test("システムを選ぶと、選んだ配色をやめて OS に従う", async ({ page }): Promise<void> => {
    const button = page.getByRole("button", { name: "テーマ" }),
      root = page.getByRole("document");
    await page.goto("/ja/");
    await button.click();
    await page.getByRole("menuitemradio", { name: "ダークテーマ" }).click();
    await button.click();
    await page.getByRole("menuitemradio", { name: "システムテーマ" }).click();

    await expect.soft(root).not.toHaveCSS("background-color", darkBackground);

    await page.reload();

    await expect.soft(root).not.toHaveCSS("background-color", darkBackground);
  });
});

// 離れたときのままのページは、ほかのページで選び直した配色と食い違うため、ほかのタブで選び直して同じ状態を作る
test.describe("選び直して「戻る」で出したページ（OS はライト）", { tag: "@theme" }, (): void => {
  test.use({ colorScheme: "light" });

  test("ほかのページで選んだダークに合わせる", async ({ context, page }): Promise<void> => {
    const checked = page.getByRole("menuitemradio", { checked: true });
    await page.goto("/ja/");
    await pickThemeElsewhere(context, "ダークテーマ");
    await page.evaluate(sendRestored);

    await expect.soft(page.getByRole("document")).toHaveCSS("background-color", darkBackground);

    await page.getByRole("button", { name: "テーマ" }).click();

    await expect.soft(checked).toHaveAccessibleName("ダークテーマ");
  });

  test("ほかのページでシステムに戻したら、OS に従う", async ({ context, page }): Promise<void> => {
    const checked = page.getByRole("menuitemradio", { checked: true });
    await page.goto("/ja/");
    await pickTheme(page, "ダークテーマ");
    await pickThemeElsewhere(context, "システムテーマ");
    await page.evaluate(sendRestored);

    await expect.soft(page.getByRole("document")).not.toHaveCSS("background-color", darkBackground);

    await page.getByRole("button", { name: "テーマ" }).click();

    await expect.soft(checked).toHaveAccessibleName("システムテーマ");
  });
});

// 本文を読み込んでから配色を当てると、そのあいだ OS の配色で表示されるため、html にクラスが付いた時点で body がまだないことを見る。
// OS と違う配色を選んだときに当てる処理は、ダークとライトで別なので、両方の向きを見る
test.describe("選んだ配色が OS と違うとき", { tag: "@theme" }, (): void => {
  test("選んだダークを、開き直すと本文より先に当てる", async ({ page }): Promise<void> => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/ja/");
    await page.getByRole("button", { name: "テーマ" }).click();
    await page.getByRole("menuitemradio", { name: "ダークテーマ" }).click();
    await page.addInitScript(recordBeforeBody);
    await page.reload();

    expect.soft(await page.evaluate(readBeforeBody)).toBe(true);
  });

  test("選んだライトを、開き直すと本文より先に当てる", async ({ page }): Promise<void> => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/ja/");
    await page.getByRole("button", { name: "テーマ" }).click();
    await page.getByRole("menuitemradio", { name: "ライトテーマ" }).click();
    await page.addInitScript(recordBeforeBody);
    await page.reload();

    expect.soft(await page.evaluate(readBeforeBody)).toBe(true);
  });
});

test.describe("選んでいないとき（OS はダーク）", { tag: "@theme" }, (): void => {
  test.use({ colorScheme: "dark" });

  test("選んでいなければ OS に従い、選んだライトを覚える", async ({ page }): Promise<void> => {
    const checked = page.getByRole("menuitemradio", { checked: true }),
      root = page.getByRole("document");
    await page.goto("/ja/");

    await expect.soft(root).toHaveCSS("background-color", darkBackground);

    await page.getByRole("button", { name: "テーマ" }).click();

    await expect.soft(checked).toHaveAccessibleName("システムテーマ");

    await page.getByRole("menuitemradio", { name: "ライトテーマ" }).click();
    await page.reload();

    await expect.soft(root).not.toHaveCSS("background-color", darkBackground);
  });
});

// 選んでいないあいだは、開いたまま OS の設定が変わると配色も変わるため、アイコンもそれに合わせて変わるかを見る
test.describe("ボタンのアイコン", { tag: "@theme" }, (): void => {
  test("明るい配色では太陽、暗い配色では月を出す", async ({ page }): Promise<void> => {
    const dark = page.getByTestId("theme-dark-icon"),
      light = page.getByTestId("theme-light-icon");
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/ja/");

    await expect.soft(light).toBeVisible();
    await expect.soft(dark).toBeHidden();

    await page.emulateMedia({ colorScheme: "dark" });

    await expect.soft(light).toBeHidden();
    await expect.soft(dark).toBeVisible();
  });
});
