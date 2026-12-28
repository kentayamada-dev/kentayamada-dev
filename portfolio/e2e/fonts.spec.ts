import { expect, test } from "@playwright/test";

// Tailwind のクラスが読む変数と、Astro がフォントの名前を入れる変数が食い違っても、ビルドは通って OS のフォントで描かれるため、ブラウザの計算値で見る。
// Astro は、フォントの名前の後ろにハッシュを付ける https://github.com/withastro/astro/blob/astro%407.5.1/packages/astro/src/assets/fonts/core/collect-component-data.ts
test.describe("フォント", { tag: "@pages" }, (): void => {
  test("文字を、サイトから配信する Noto Sans JP で描く", async ({ page }): Promise<void> => {
    await page.goto("/ja/");

    await expect
      .soft(page.getByRole("main"))
      .toHaveCSS("font-family", /^"?Noto Sans JP-[\da-f]+"?, sans-serif$/v);
  });
});
