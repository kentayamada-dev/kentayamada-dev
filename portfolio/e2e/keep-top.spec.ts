import { devices, expect, test } from "@playwright/test";

import { pages } from "./built-pages.ts";

// 画面が低くなる分（shift の toolbar）より小さいずれと、大きい移動
const farTop = 600,
  nearTop = 60,
  // どれもページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
  // ページが、いちばん上からどれだけ下にずれているかを返す。位置は小数になることがあるため、四捨五入する
  readTop = (): string => `${String(Math.round(globalThis.scrollY))}px`,
  // ページを動かし、scroll が届くのを待つ
  scrollDown = async (top: number): Promise<void> => {
    const { promise, resolve } = Promise.withResolvers<Event>();
    globalThis.addEventListener("scroll", resolve, { once: true });
    globalThis.scrollTo({ top });
    await promise;
  },
  // アプリ内ブラウザがツールバーの分の余白を足したときのまね。ページが動き、画面が低くなったことが、scroll より先に届く
  shift = (top: number): void => {
    const toolbar = 120;
    globalThis.scrollTo({ top });
    Object.defineProperty(globalThis, "innerHeight", {
      configurable: true,
      value: globalThis.innerHeight - toolbar,
    });
    globalThis.visualViewport?.dispatchEvent(new Event("resize"));
  },
  // 記事を足すか消しても直さずに済むよう、画面より長いページとして使う記事は、ビルドしたページから選ぶ
  { path: article } = pages.find(({ path }): boolean => /^\/ja\/blog\/./v.test(path)) ?? {
    path: "",
  };

// アプリ内ブラウザは Playwright で動かせないため、そのときに届くイベントをまねる
test.describe("アプリ内ブラウザでずれたページ", { tag: "@pages" }, (): void => {
  test.use({ viewport: devices["Pixel 10"].viewport });

  test("触る前にツールバーの分だけずれたら、いちばん上に戻す", async ({ page }): Promise<void> => {
    await page.goto(article);
    await page.evaluate(shift, nearTop);

    expect.soft(await page.evaluate(readTop)).toBe("0px");
  });

  // 途中で再読み込みすると、ブラウザは元の位置から表示する
  test("ツールバーの分より大きく動いていたら、動かさない", async ({ page }): Promise<void> => {
    await page.goto(article);
    await page.evaluate(shift, farTop);

    expect.soft(await page.evaluate(readTop)).toBe("600px");
  });

  // 読んでいる途中で画面が低くなっても、上に戻ってしまわないようにする
  test("スクロールしたあとは、動かさない", async ({ page }): Promise<void> => {
    await page.goto(article);
    await page.evaluate(scrollDown, nearTop);
    await page.evaluate(shift, nearTop);

    expect.soft(await page.evaluate(readTop)).toBe("60px");
  });

  // 指で動かし始めたときは、scroll が届く前でも、読む人が動かしている
  test("触ったあとは、動かさない", async ({ page }): Promise<void> => {
    await page.goto(article);
    await page.getByRole("heading", { level: 1 }).click();
    await page.evaluate(shift, nearTop);

    expect.soft(await page.evaluate(readTop)).toBe("60px");
  });
});
