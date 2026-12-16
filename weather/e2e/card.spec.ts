import type { ViewportSize } from "@playwright/test";
import { devices, expect, test } from "@playwright/test";

import type { Weather } from "../src/forecast.ts";
import { weatherImage } from "../src/image.ts";
import type { Slot } from "../src/sky.ts";

interface Scene {
  readonly screenshot: readonly string[];
  readonly svg: string;
}

interface View extends Scene {
  readonly size: string;
  readonly viewport: ViewportSize;
}

// 画面の幅が足りなければ縮め、足りれば元の大きさで表示する。GitHub の README も、画像を幅に合わせて縮める
const cardStyle =
    "body { margin: 0; } main { width: min(100vw, 800px); } img, svg { display: block; width: 100%; height: auto; }",
  documentOf = (card: string, style: string): string =>
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>weather</title><style>${style}</style></head><body><main data-testid="card">${card}</main></body></html>`,
  // README と同じく、SVG を img で読み込む
  embedded = (svg: string): string =>
    `<img alt="" src="data:image/svg+xml,${encodeURIComponent(svg)}">`,
  // 字形の細部はブラウザごとに違い、文字の形だけで見た目の比較が失敗するため、ブラウザどうしで比べるときは文字を消す。
  // 文字は svg の直下の <use> で描いている。src/image.ts で文字の描き方を変えるときは、ここも合わせる
  hideText = "svg > use { display: none; }",
  // 時間帯ごとに、その時間帯に入る日本時間の時刻。2026 年 12 月 24 日は満月で、晴れの夜に月のまわりの光をいちばん強く描く
  times: Readonly<Record<Slot, string>> = {
    afternoon: "2026-12-24T13:00:00+09:00",
    evening: "2026-12-24T18:00:00+09:00",
    morning: "2026-12-24T08:00:00+09:00",
    night: "2026-12-24T22:00:00+09:00",
  },
  weathers: readonly Weather[] = ["clear", "cloudy", "rain", "sleet", "snow", "unknown"],
  // 天気と時間帯のすべての組み合わせを描く
  scenes: readonly Scene[] = weathers.flatMap((weather): Scene[] =>
    Object.entries(times).map(
      ([slot, time]): Scene => ({
        screenshot: [weather, `${slot}.png`],
        svg: weatherImage(Date.parse(time), "Tokyo", { high: "10", low: "5", weather }),
      }),
    ),
  ),
  // ブラウザどうしを比べるため、どのプロジェクトでも同じ大きさの画面にして撮る。大きさは、デスクトップとスマートフォンの 2 とおり
  viewports: readonly (readonly [string, ViewportSize])[] = [
    ["desktop", devices["Desktop Chrome"].viewport],
    ["mobile", devices["Pixel 10"].viewport],
  ],
  views: readonly View[] = scenes.flatMap(({ screenshot, svg }): View[] =>
    viewports.map(([size, viewport]): View => ({ screenshot, size, svg, viewport })),
  );

// 雲・雨・雪・星は動き、撮るたびに絵が変わるため、動きを減らす設定で止めて撮る
test.use({ reducedMotion: "reduce" });

// 同じブラウザで、インラインの SVG を基準に先に撮ってから、img で埋め込んだものと比べるため、タグで分けて動かす。
// タグを変えるときは、package.json の test:embed の --grep も合わせる。
// 既定では CSS の 1px を 1 画素にして撮り、高精細の画面で粗く描かれても違いが消えるため、端末の画素のまま撮る
// https://github.com/microsoft/playwright/blob/v1.65.1/docs/src/api/params.md（screenshot-option-scale-default-css の節）
test.describe("インラインで描いたカード", { tag: "@inline" }, (): void => {
  // 撮る場面は天気と時間帯の組み合わせの数だけあり、撮る expect は場面ごとの処理のなかにあるので、テストの最後の文を expect にできないため
  // https://github.com/mskelton/eslint-plugin-playwright/blob/v2.12.2/src/rules/prefer-ending-with-an-expect.ts#L39-L63
  // oxlint-disable-next-line playwright/prefer-ending-with-an-expect
  test("ブラウザごとに、比べる基準として撮る", async ({ context }, { project }): Promise<void> => {
    await Promise.all(
      scenes.map(async ({ screenshot, svg }): Promise<void> => {
        const tab = await context.newPage();
        await tab.setContent(documentOf(svg, cardStyle));
        await expect
          .soft(tab.getByTestId("card"))
          .toHaveScreenshot([project.name, ...screenshot], { scale: "device" });
      }),
    );
  });
});

test.describe("img で埋め込んだカード", { tag: "@embedded" }, (): void => {
  // 撮る場面は天気と時間帯の組み合わせの数だけあり、比べる expect は場面ごとの処理のなかにあるので、テストの最後の文を expect にできないため
  // https://github.com/mskelton/eslint-plugin-playwright/blob/v2.12.2/src/rules/prefer-ending-with-an-expect.ts#L39-L63
  // oxlint-disable-next-line playwright/prefer-ending-with-an-expect
  test("同じブラウザでインラインで描いたときと、同じに描かれる", async ({ context }, {
    project,
  }): Promise<void> => {
    await Promise.all(
      scenes.map(async ({ screenshot, svg }): Promise<void> => {
        const tab = await context.newPage();
        await tab.setContent(documentOf(embedded(svg), cardStyle));
        await expect
          .soft(tab.getByTestId("card"))
          .toHaveScreenshot([project.name, ...screenshot], { scale: "device" });
      }),
    );
  });
});

// 基準の画像を Chromium で先に撮ってから比べるため、見た目の比較だけを分けて動かせるよう、タグを付ける。
// タグを変えるときは、package.json の test:visual の --grep も合わせる
test.describe("カードの空の絵", { tag: "@visual" }, (): void => {
  // 撮る場面は天気と時間帯の組み合わせの数だけあり、比べる expect は場面ごとの処理のなかにあるので、テストの最後の文を expect にできないため
  // https://github.com/mskelton/eslint-plugin-playwright/blob/v2.12.2/src/rules/prefer-ending-with-an-expect.ts#L39-L63
  // oxlint-disable-next-line playwright/prefer-ending-with-an-expect
  test("どのブラウザでも同じ", async ({ context }): Promise<void> => {
    await Promise.all(
      views.map(async ({ screenshot, size, svg, viewport }): Promise<void> => {
        const tab = await context.newPage();
        await tab.setViewportSize(viewport);
        await tab.setContent(documentOf(svg, `${cardStyle} ${hideText}`));
        await expect.soft(tab.getByTestId("card")).toHaveScreenshot([size, ...screenshot]);
      }),
    );
  });
});
