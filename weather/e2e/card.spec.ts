import type { FullConfig, ViewportSize } from "@playwright/test";
import { devices, expect, test } from "@playwright/test";

import type { Weather } from "../src/forecast.ts";
import { weatherImage } from "../src/image.ts";
import type { Slot } from "../src/sky.ts";

type UpdateSnapshots = FullConfig["updateSnapshots"];

interface Scene {
  readonly screenshot: readonly string[];
  readonly svg: string;
  readonly title: string;
}

interface View extends Scene {
  readonly maxDiffPixels: number;
  readonly size: string;
  readonly viewport: ViewportSize;
}

// 画面の幅が足りなければ縮め、足りれば元の大きさで表示する。GitHub の README も、画像を幅に合わせて縮める。
// カードの縦横比は 1:4 なので、高さに 1px 未満の端数が出ないよう、幅を 4px の倍数に切り下げる
const cardStyle =
    "body { margin: 0; } main { width: min(round(down, 100vw, 4px), 800px); } img, svg { display: block; width: 100%; height: auto; }",
  // スマートフォンのブラウザは、viewport の指定がないページを端末より広い幅で描き、カードが画面の幅に縮まらないため、幅を端末に合わせる
  documentOf = (card: string, style: string): string =>
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>weather</title><style>${style}</style></head><body><main data-testid="card">${card}</main></body></html>`,
  embedded = (svg: string): string =>
    `<img alt="" src="data:image/svg+xml,${encodeURIComponent(svg)}">`,
  forecasts: readonly Weather[] = ["clear", "cloudy", "rain", "sleet", "snow", "unknown"],
  // 雲・雨・雪・星は動き、撮るたびに絵が変わるため、動きを止めるスタイルを SVG に足して撮る。
  // Playwright の reducedMotion も、撮るときにアニメーションを止める処理も、img に埋め込んだ SVG のなかには届かなかった
  frozen = (svg: string): string =>
    svg.replaceAll("</svg>", "<style>* { animation: none !important; }</style></svg>"),
  // 字形の細部はブラウザごとに違い、文字の形だけで見た目の比較が失敗するため、ブラウザどうしで比べるときは文字を消す。
  // 文字は svg の直下の <use> で描いている。src/image.ts で文字の描き方を変えるときは、ここも合わせる
  hideText = "svg > use { display: none; }",
  inline = (svg: string): string => svg,
  // WebKit は、文字がぼやけていなくても、img とインラインで文字の縁などを数画素だけ違えて描く（CI の mobile-safari の夜で、文字の縁が 21 画素）。
  // その差は許し、ぼやけたとき（https://github.com/kentayamada-dev/kentayamada-dev/pull/373 の検証で 5495 画素）は落とす画素数
  leeway = 40,
  // 時間帯ごとに、その時間帯に入る日本時間の時刻。2026 年 12 月 24 日は満月で、晴れの夜に月のまわりの光をいちばん強く描く
  moments: Readonly<Record<Slot, string>> = {
    afternoon: "2026-12-24T13:00:00+09:00",
    evening: "2026-12-24T18:00:00+09:00",
    morning: "2026-12-24T08:00:00+09:00",
    night: "2026-12-24T22:00:00+09:00",
  },
  // カードの描き方を、Playwright の updateSnapshots の値ごとに決める
  placements: Readonly<Record<UpdateSnapshots, (svg: string) => string>> = {
    all: inline,
    changed: embedded,
    default: embedded,
    missing: embedded,
    none: embedded,
  },
  // 天気と時間帯のすべての組み合わせを描く
  scenes: readonly Scene[] = forecasts.flatMap((weather): Scene[] =>
    Object.entries(moments).map(([slot, time]): Scene => ({
      screenshot: [weather, `${slot}.png`],
      svg: frozen(weatherImage(Date.parse(time), "Tokyo", { high: "10", low: "5", weather })),
      title: `${weather}/${slot}`,
    })),
  ),
  // ブラウザどうしの比較で許す差の画素数。デスクトップの幅では、どのブラウザも同じ絵を描くため、差を許さない
  // 検証用: Chromium 以外で星を消す
  starless = (name: string): string =>
    new Map([["chromium", ""]]).get(name) ?? ".stars { display: none; }",
  strict = 0,
  // Chromium のほかのブラウザは、スマートフォンの幅のみぞれと雪を、Chromium と数画素だけ違えて描く（CI で 360×90 の画像のうち最大 20 画素）
  tolerance = 0,
  // ブラウザどうしを比べるため、どのプロジェクトでも同じ大きさの画面にして撮る。大きさは、デスクトップとスマートフォンの 2 とおり
  viewports: readonly (readonly [string, ViewportSize, number])[] = [
    ["desktop", devices["Desktop Chrome"].viewport, strict],
    ["mobile", devices["Pixel 10"].viewport, tolerance],
  ],
  views: readonly View[] = scenes.flatMap(({ screenshot, svg, title }): View[] =>
    viewports.map(([size, viewport, maxDiffPixels]): View => ({
      maxDiffPixels,
      screenshot,
      size,
      svg,
      title: `${size}/${title}`,
      viewport,
    })),
  );

// 同じブラウザで、インラインの SVG を基準に先に撮ってから、img で埋め込んだものと比べる。
// 基準を撮り直す実行（--update-snapshots=all）ではインラインで描き、ほかの実行では README と同じく img で埋め込む。
// タグを変えるときは、package.json の test:embed の --grep も合わせる
test.describe("img で埋め込んだカードが、インラインと同じ", { tag: "@embed" }, (): void => {
  // 全場面のタブを 1 つのブラウザで同時に開いて撮ったとき、Firefox が止まって撮影が時間切れになったため、場面ごとにテストを分ける
  // https://github.com/kentayamada-dev/kentayamada-dev/pull/380
  for (const { screenshot, svg, title } of scenes) {
    test(title, async ({ page }, { config, project }): Promise<void> => {
      const { [config.updateSnapshots]: form } = placements;
      await page.setContent(documentOf(form(svg), cardStyle));

      // 既定では CSS の 1px を 1 画素にして撮り、高精細の画面で粗く描かれても違いが消えるため、端末の画素のまま撮る
      // https://github.com/microsoft/playwright/blob/v1.65.1/docs/src/api/params.md?plain=1#L1413-L1418
      await expect.soft(page.getByTestId("card")).toHaveScreenshot([project.name, ...screenshot], {
        maxDiffPixels: leeway,
        scale: "device",
      });
    });
  }
});

// 基準の画像を Chromium で先に撮ってから比べるため、見た目の比較だけを分けて動かせるよう、タグを付ける。
// タグを変えるときは、package.json の test:visual の --grep も合わせる
test.describe("カードの空の絵が、どのブラウザでも同じ", { tag: "@visual" }, (): void => {
  // 全場面のタブを 1 つのブラウザで同時に開いて撮ったとき、Firefox が止まって撮影が時間切れになったため、場面ごとにテストを分ける
  // https://github.com/kentayamada-dev/kentayamada-dev/pull/380
  for (const { maxDiffPixels, screenshot, size, svg, title, viewport } of views) {
    test(title, async ({ page }, { project }): Promise<void> => {
      await page.setViewportSize(viewport);
      await page.setContent(documentOf(svg, `${cardStyle} ${hideText} ${starless(project.name)}`));

      await expect
        .soft(page.getByTestId("card"))
        .toHaveScreenshot([size, ...screenshot], { maxDiffPixels });
    });
  }
});
