import { expect, test } from "@playwright/test";

import { readmeHeader } from "@/readme-header.ts";
import type { Weather } from "@/tokyo-forecast.ts";

interface Drawing {
  readonly clouds: boolean;
  readonly moon: boolean;
  readonly rain: boolean;
  readonly snow: boolean;
  readonly stars: boolean;
  readonly sun: boolean;
}

interface Picture {
  readonly decoded: boolean;
  readonly height: number;
  readonly width: number;
}

// 予報の天気ごとに、time の時刻で描いた SVG に、雲・月・雨・雪・星・太陽の層があるかを返す
const drawingsAt = (time: string, weathers: readonly Weather[]): Drawing[] =>
    weathers.map((weather): Drawing => {
      const svg = readmeHeader(Date.parse(time), weather);
      return {
        clouds: svg.includes('class="clouds"'),
        moon: svg.includes('class="moon"'),
        rain: svg.includes('class="rain'),
        snow: svg.includes('class="snow'),
        stars: svg.includes('class="stars"'),
        sun: svg.includes('class="sun"'),
      };
    }),
  // SVG の <title> と <text> の中身
  elementText = /<(?:title|text) [^>]*>(?<text>[^<]+)<\//gv,
  // README に載せたときの大きさ。src/readme-header.ts の <svg> の width と height を変えるときは、ここも合わせる
  headerHeight = 200,
  headerWidth = 800,
  // 画像を、このブラウザで読めるかと、読んだ大きさを返す。
  // ページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
  readPicture = async (src: string): Promise<Picture> => {
    const { document: doc } = globalThis,
      image = Object.assign(doc.createElement("img"), { src }),
      // 読めない画像では decode() が拒否されるため、拒否も結果として受け取る
      [decoding] = await Promise.allSettled([image.decode()]);
    return {
      decoded: decoding.status === "fulfilled",
      height: image.naturalHeight,
      width: image.naturalWidth,
    };
  },
  readTexts = (svg: string): string[] =>
    [...svg.matchAll(elementText)].map(({ groups: { text = "" } = {} }): string => text),
  // 引数の time の時刻に描いた SVG の、<title> と、画像に描く <text> の中身を、並んだ順に返す
  textsAt = (time: string, weather: Weather): string[] =>
    readTexts(readmeHeader(Date.parse(time), weather));

test.describe("プロフィールに載せるヘッダーの文字", { tag: "@readme" }, (): void => {
  test("日本時間の時刻で、あいさつが変わる", (): void => {
    const texts = [
      "2026-12-15T04:59:59+09:00",
      "2026-12-15T05:00:00+09:00",
      "2026-12-15T10:59:59+09:00",
      "2026-12-15T11:00:00+09:00",
      "2026-12-15T16:59:59+09:00",
      "2026-12-15T17:00:00+09:00",
      "2026-12-15T19:59:59+09:00",
      "2026-12-15T20:00:00+09:00",
    ].map((time): string[] => textsAt(time, "unknown"));
    expect.soft(texts).toStrictEqual([
      ["Up late?", "Up late?"],
      ["Good morning", "Good morning"],
      ["Good morning", "Good morning"],
      ["Good afternoon", "Good afternoon"],
      ["Good afternoon", "Good afternoon"],
      ["Good evening", "Good evening"],
      ["Good evening", "Good evening"],
      ["Up late?", "Up late?"],
    ]);
  });

  test("行事の日でも、どの天気でも、あいさつだけを書く", (): void => {
    const forecasts: readonly Weather[] = ["clear", "cloudy", "rain", "sleet", "snow", "unknown"],
      texts = forecasts.map((weather): string[] => textsAt("2026-12-24T12:00:00+09:00", weather));
    expect.soft(texts).toStrictEqual([
      ["Good afternoon", "Good afternoon"],
      ["Good afternoon", "Good afternoon"],
      ["Good afternoon", "Good afternoon"],
      ["Good afternoon", "Good afternoon"],
      ["Good afternoon", "Good afternoon"],
      ["Good afternoon", "Good afternoon"],
    ]);
  });
});

test.describe("プロフィールに載せるヘッダーの絵", { tag: "@readme" }, (): void => {
  test("予報の天気に合わせて、太陽・雲・雨・雪を描く", (): void => {
    const drawings = drawingsAt("2026-12-15T12:00:00+09:00", [
      "clear",
      "cloudy",
      "rain",
      "sleet",
      "snow",
      "unknown",
    ]);
    expect.soft(drawings).toStrictEqual([
      { clouds: false, moon: false, rain: false, snow: false, stars: false, sun: true },
      { clouds: true, moon: false, rain: false, snow: false, stars: false, sun: false },
      { clouds: true, moon: false, rain: true, snow: false, stars: false, sun: false },
      { clouds: true, moon: false, rain: true, snow: true, stars: false, sun: false },
      { clouds: true, moon: false, rain: false, snow: true, stars: false, sun: false },
      { clouds: false, moon: false, rain: false, snow: false, stars: false, sun: false },
    ]);
  });

  test("晴れの夜は、太陽の代わりに月と星を描く", (): void => {
    const drawings = drawingsAt("2026-12-15T22:00:00+09:00", ["clear", "cloudy", "unknown"]);
    expect.soft(drawings).toStrictEqual([
      { clouds: false, moon: true, rain: false, snow: false, stars: true, sun: false },
      { clouds: true, moon: false, rain: false, snow: false, stars: false, sun: false },
      { clouds: false, moon: false, rain: false, snow: false, stars: false, sun: false },
    ]);
  });
});

test.describe("プロフィールに載せるヘッダーの配信", { tag: "@readme" }, (): void => {
  test("応答は、GitHub のプロキシにキャッシュさせない", async ({ request }): Promise<void> => {
    const response = await request.get("/readme/header.svg");
    expect.soft(response.headers()).toMatchObject({
      "cache-control": "no-cache",
      "content-type": "image/svg+xml; charset=utf-8",
    });
  });

  test("このブラウザで、載せる大きさの画像として読める", async ({ page }): Promise<void> => {
    await page.goto("/ja/");
    expect.soft(await page.evaluate(readPicture, "/readme/header.svg")).toStrictEqual({
      decoded: true,
      height: headerHeight,
      width: headerWidth,
    });
  });
});
