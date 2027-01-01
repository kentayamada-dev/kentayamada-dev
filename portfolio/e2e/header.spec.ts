import { devices, expect, test } from "@playwright/test";

import { pages } from "./built-pages.ts";

// どれもページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
// リンクで移った見出しの上の端が、ヘッダーの下の端から、下にどれだけ離れているかを返す。位置は小数になるため、四捨五入する
const readGap = (): string => {
    const { document: doc } = globalThis,
      header = doc.querySelector("body > header") ?? doc.documentElement,
      target = doc.querySelector(":target") ?? doc.documentElement,
      { bottom } = header.getBoundingClientRect(),
      { top } = target.getBoundingClientRect();
    return `${String(Math.round(top - bottom))}px`;
  },
  // ページを動かしてカードをヘッダーに重ね、ヘッダーが手前にあるかを返す
  readHeaderInFront = (): boolean => {
    const { document: doc } = globalThis,
      card = doc.querySelector("[data-testid=card]") ?? doc.documentElement,
      half = 0.5,
      header = doc.querySelector("body > header") ?? doc.documentElement,
      { height, width } = header.getBoundingClientRect();
    card.scrollIntoView();
    // カードはヘッダーのすぐ下で止まるため、ヘッダーの高さだけ、さらに動かす
    globalThis.scrollBy({ top: height });
    return header.contains(doc.elementFromPoint(width * half, height * half));
  },
  scrollToEnd = (): void => {
    const { document: doc } = globalThis;
    globalThis.scrollTo({ top: doc.documentElement.scrollHeight });
  },
  // 記事を足すか消しても直さずに済むよう、見出しのあるページとして使う記事は、ビルドしたページから選ぶ
  { path: article } = pages.find(({ path }): boolean => /^\/ja\/blog\/./v.test(path)) ?? {
    path: "",
  };

// 画面が md より狭いときだけ、ヘッダーを画面の上に貼り付けるため、どのプロジェクトでも狭い画面で動かす
test.describe("狭い画面のヘッダー", { tag: "@pages" }, (): void => {
  test.use({ viewport: devices["Pixel 10"].viewport });

  test("ページを下まで動かしても、画面の上に残す", async ({ page }): Promise<void> => {
    await page.goto(article);
    await page.evaluate(scrollToEnd);

    await expect.soft(page.getByTestId("post-header")).not.toBeInViewport();
    await expect.soft(page.getByRole("button", { name: "プロフィール" })).toBeInViewport();
    await expect.soft(page.getByRole("button", { name: "言語" })).toBeInViewport();
  });

  // 止まる位置をヘッダーの高さだけ下げないと、移った見出しがヘッダーの裏に隠れる
  test("見出しのリンクで移ると、見出しをヘッダーの下に出す", async ({ page }): Promise<void> => {
    await page.goto(article);
    const depth = 2,
      headings = page.getByRole("article").getByRole("heading", { level: depth }),
      [heading = headings] = await headings.all();
    await heading.getByRole("link").click();

    await expect
      .poll(async (): Promise<string> => {
        const gap = await page.evaluate(readGap);
        return gap;
      })
      .toBe("20px");
  });

  // カードは位置を指定していて、ヘッダーよりあとにあるため、重なりの順を決めないと、ヘッダーの手前に描かれる
  test("ページのカードと重なっても、手前に出す", async ({ page }): Promise<void> => {
    // ページが短いと、カードがヘッダーに重なるまで動かせないため、画面を低くする
    const height = 240;
    await page.setViewportSize({ height, width: devices["Pixel 10"].viewport.width });
    await page.goto("/ja/blog/");

    expect.soft(await page.evaluate(readHeaderInFront)).toBe(true);
  });
});
