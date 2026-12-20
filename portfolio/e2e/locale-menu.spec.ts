import { expect, test } from "@playwright/test";

// 開いたページに印を付け、読み込み直すと印が消えることで、ページを読み込み直したかを見分ける。
// ページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
const mark = (): void => {
    Reflect.set(globalThis, "marked", true);
  },
  readMark = (): boolean => Reflect.get(globalThis, "marked") === true;

test.describe("言語のメニューのチェック", { tag: "@i18n" }, (): void => {
  test("開いているページの言語にチェックを付ける", async ({ page }): Promise<void> => {
    const checked = page.getByRole("menuitemradio", { checked: true });
    await page.goto("/ja/");
    await page.getByRole("button", { name: "言語" }).click();

    await expect.soft(checked).toHaveAccessibleName("日本語");

    await page.goto("/en/");
    await page.getByRole("button", { name: "Language" }).click();

    await expect.soft(checked).toHaveAccessibleName("English");
  });
});

test.describe("言語のメニューで選ぶ", { tag: "@i18n" }, (): void => {
  test("いまの言語を選ぶと、読み込み直さずに閉じ、選んだ言語を覚える", async ({
    context,
    page,
  }): Promise<void> => {
    const button = page.getByRole("button", { name: "言語" });
    await page.goto("/ja/");
    await page.evaluate(mark);
    await button.click();
    await page.getByRole("menuitemradio", { name: "日本語" }).click();

    await expect.soft(page.getByRole("menu")).toBeHidden();
    await expect.soft(button).toBeFocused();
    expect.soft(await page.evaluate(readMark)).toBe(true);
    expect
      .soft(await context.cookies())
      .toStrictEqual([expect.objectContaining({ name: "__Host-locale", value: "ja" })]);
  });

  test("キーの Space でも、もう一方の言語を選んで移る", async ({ page }): Promise<void> => {
    await page.goto("/ja/");
    await page.getByRole("button", { name: "言語" }).focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");

    await expect.soft(page.getByRole("menuitemradio", { name: "English" })).toBeFocused();

    await page.keyboard.press("Space");

    await expect.soft(page).toHaveURL("/en/");
  });
});
