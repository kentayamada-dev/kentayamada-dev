import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { axeRules } from "./axe-rules.ts";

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

// 閉じたメニューは隠れていて、ページ全体の検査では調べられないため、開いてから検査する。このテストをやめるときは、e2e/pages.spec.ts で閉じたメニューを検査から外すのも見直す
test.describe("開いた言語のメニューのアクセシビリティ", { tag: "@i18n" }, (): void => {
  test("ライトとダークの配色で開いても、違反がない", async ({ page }): Promise<void> => {
    // 選んでいない項目のチェックは隠してあり、hidden-content が要確認に出すため外す。どの項目でも同じアイコンで、選んだ項目のものは検査される
    const axe = new AxeBuilder({ page })
      .include("[data-menu=locale] [role=menu]")
      .exclude("[aria-checked=false] svg")
      .options({ rules: axeRules });
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/ja/");
    await page.getByRole("button", { name: "言語" }).click();

    expect.soft(await axe.analyze(), "ライト").toMatchObject({ incomplete: [], violations: [] });

    await page.emulateMedia({ colorScheme: "dark" });

    expect.soft(await axe.analyze(), "ダーク").toMatchObject({ incomplete: [], violations: [] });
  });
});
