import { expect, test } from "@playwright/test";

import { readmeHeader } from "@/readme-header.ts";
import type { Conditions, Weather } from "@/tokyo-forecast.ts";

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
      const svg = readmeHeader(Date.parse(time), { high: "", low: "", weather });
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
  // 引数の time の時刻に、気温が予報にないものとして描いた SVG の、<title> と、画像に描く <text> の中身を、並んだ順に返す
  textsAt = (time: string, weather: Weather): string[] =>
    readTexts(readmeHeader(Date.parse(time), { high: "", low: "", weather }));

test.describe("プロフィールに載せるヘッダーの言葉", { tag: "@readme" }, (): void => {
  test("日本時間の時刻で、言葉が変わる", (): void => {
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
      ["The night is calm. Welcome.", "The night is calm. Welcome.", "Tokyo"],
      ["A fresh start. Glad you came.", "A fresh start. Glad you came.", "Tokyo"],
      ["A fresh start. Glad you came.", "A fresh start. Glad you came.", "Tokyo"],
      ["Glad you stopped by.", "Glad you stopped by.", "Tokyo"],
      ["Glad you stopped by.", "Glad you stopped by.", "Tokyo"],
      ["Rest a while this evening.", "Rest a while this evening.", "Tokyo"],
      ["Rest a while this evening.", "Rest a while this evening.", "Tokyo"],
      ["The night is calm. Welcome.", "The night is calm. Welcome.", "Tokyo"],
    ]);
  });

  test("予報の天気に合わせた一言を書き、行事の日も一言だけにする", (): void => {
    const christmasEve = "2026-12-24T12:00:00+09:00",
      forecasts: readonly Weather[] = ["clear", "cloudy", "rain", "sleet", "snow", "unknown"],
      texts = forecasts.map((weather): string[] => textsAt(christmasEve, weather));
    expect.soft(texts).toStrictEqual([
      ["Soft sunlight. Stay a while.", "Soft sunlight. Stay a while.", "Tokyo"],
      ["Soft clouds. Stay a while.", "Soft clouds. Stay a while.", "Tokyo"],
      ["Rain outside. Stay a while.", "Rain outside. Stay a while.", "Tokyo"],
      ["Sleet falls. Take your time.", "Sleet falls. Take your time.", "Tokyo"],
      ["Falling snow. Stay a while.", "Falling snow. Stay a while.", "Tokyo"],
      ["Glad you stopped by.", "Glad you stopped by.", "Tokyo"],
    ]);
  });
});

test.describe("プロフィールに載せるヘッダーの場所と気温", { tag: "@readme" }, (): void => {
  test("左下に、場所と、予報にある今日の最低・最高気温を書く", (): void => {
    const noon = Date.parse("2026-12-15T12:00:00+09:00"),
      samples: readonly Conditions[] = [
        { high: "10", low: "6", weather: "clear" },
        { high: "0", low: "-3", weather: "clear" },
        { high: "10", low: "", weather: "clear" },
        { high: "", low: "", weather: "clear" },
      ],
      texts = samples.map((conditions): string[] => readTexts(readmeHeader(noon, conditions)));
    expect.soft(texts).toStrictEqual([
      ["Soft sunlight. Stay a while.", "Soft sunlight. Stay a while.", "Tokyo · 6° / 10°"],
      ["Soft sunlight. Stay a while.", "Soft sunlight. Stay a while.", "Tokyo · -3° / 0°"],
      ["Soft sunlight. Stay a while.", "Soft sunlight. Stay a while.", "Tokyo · — / 10°"],
      ["Soft sunlight. Stay a while.", "Soft sunlight. Stay a while.", "Tokyo"],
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
