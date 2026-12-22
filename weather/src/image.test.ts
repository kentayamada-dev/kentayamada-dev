import { describe, expect, test } from "vitest";

import type { Conditions, Weather } from "./forecast.ts";
import { weatherImage } from "./image.ts";

interface Drawing {
  readonly clouds: boolean;
  readonly moon: boolean;
  readonly rain: boolean;
  readonly snow: boolean;
  readonly stars: boolean;
  readonly sun: boolean;
}

// SVG の、月のまわりの光の中心の不透明度
const centerGlow = /<stop offset="0" stop-color="#f4f1e0" stop-opacity="(?<glow>[^"]+)"/gv,
  // 予報の天気ごとに、time の時刻で描いた SVG に、雲・月・雨・雪・星・太陽の層があるかを返す
  drawingsAt = (time: string, weathers: readonly Weather[]): Drawing[] =>
    weathers.map((weather): Drawing => {
      const svg = weatherImage(Date.parse(time), "Tokyo", { high: "", low: "", weather });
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
  // SVG の、フィルターを掛けた文字（<text> と、それを写す <use>）
  filteredText = /<(?:text|use)\b[^>]*\bfilter=[^>]*>/gv,
  // 晴れの予報で、time の時刻に描いた SVG から、月のまわりの光の中心の不透明度を返す
  glowAt = (time: string): string[] => {
    const svg = weatherImage(Date.parse(time), "Tokyo", { high: "", low: "", weather: "clear" });
    return [...svg.matchAll(centerGlow)].map(({ groups: { glow = "" } = {} }): string => glow);
  },
  readTexts = (svg: string): string[] =>
    [...svg.matchAll(elementText)].map(({ groups: { text = "" } = {} }): string => text),
  // 引数の time の時刻に、気温が予報にないものとして描いた SVG の、<title> と、画像に描く <text> の中身を、並んだ順に返す
  textsAt = (time: string, weather: Weather): string[] =>
    readTexts(weatherImage(Date.parse(time), "Tokyo", { high: "", low: "", weather })),
  // 正午に、name の場所と conditions の天気と気温で描いた SVG の、右下に書く文字を返す
  writtenPlace = (name: string, conditions: Conditions): string => {
    const noon = Date.parse("2026-12-15T12:00:00+09:00"),
      texts = readTexts(weatherImage(noon, name, conditions));
    return texts.at(-1) ?? "";
  };

describe("プロフィールに載せるヘッダーの言葉", (): void => {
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

    expect(texts).toStrictEqual([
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

    expect(texts).toStrictEqual([
      ["Soft sunlight. Stay a while.", "Soft sunlight. Stay a while.", "Tokyo"],
      ["Soft clouds. Stay a while.", "Soft clouds. Stay a while.", "Tokyo"],
      ["Rain outside. Stay a while.", "Rain outside. Stay a while.", "Tokyo"],
      ["Sleet falls. Take your time.", "Sleet falls. Take your time.", "Tokyo"],
      ["Falling snow. Stay a while.", "Falling snow. Stay a while.", "Tokyo"],
      ["Glad you stopped by.", "Glad you stopped by.", "Tokyo"],
    ]);
  });

  test("文字にフィルターを掛けない", (): void => {
    const svg = weatherImage(Date.parse("2026-12-15T22:00:00+09:00"), "Tokyo", {
      high: "10",
      low: "5",
      weather: "cloudy",
    });

    expect(svg.match(filteredText)).toBeNull();
  });
});

describe("プロフィールに載せるヘッダーの場所と気温", (): void => {
  test("右下に、引数の場所と、予報にある今日の最高・最低気温を書く", (): void => {
    const places = [
      writtenPlace("Tokyo", { high: "10", low: "6", weather: "clear" }),
      writtenPlace("Hokkaido", { high: "0", low: "-3", weather: "clear" }),
      writtenPlace("Tokyo", { high: "10", low: "", weather: "clear" }),
      writtenPlace("Okinawa", { high: "", low: "", weather: "clear" }),
    ];

    expect(places).toStrictEqual([
      "Tokyo · 10℃ / 6℃",
      "Hokkaido · 0℃ / -3℃",
      "Tokyo · 10℃ / —",
      "Okinawa",
    ]);
  });
});

describe("プロフィールに載せるヘッダーの絵", (): void => {
  test("予報の天気に合わせて、太陽・雲・雨・雪を描く", (): void => {
    const drawings = drawingsAt("2026-12-15T12:00:00+09:00", [
      "clear",
      "cloudy",
      "rain",
      "sleet",
      "snow",
      "unknown",
    ]);

    expect(drawings).toStrictEqual([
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

    expect(drawings).toStrictEqual([
      { clouds: false, moon: true, rain: false, snow: false, stars: true, sun: false },
      { clouds: true, moon: false, rain: false, snow: false, stars: false, sun: false },
      { clouds: false, moon: false, rain: false, snow: false, stars: false, sun: false },
    ]);
  });

  test("晴れの夜は、新月の日に月のまわりの光を消し、満月の日に強める", (): void => {
    // 国立天文台の暦要項で、2026 年 12 月 9 日 9:52 が朔（新月）、24 日 10:28 が望（満月）
    const glows = [glowAt("2026-12-09T22:00:00+09:00"), glowAt("2026-12-24T22:00:00+09:00")];

    expect(glows).toStrictEqual([["0"], ["0.35"]]);
  });
});
