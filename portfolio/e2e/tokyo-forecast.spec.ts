import { expect, test } from "@playwright/test";

import type { Conditions, Weather } from "@/tokyo-forecast.ts";
import { latestForecast, temperaturesAt, weatherAt } from "@/tokyo-forecast.ts";

// 府県天気予報（Ｒ１）の電文から、読むのに要る部分を残したもの。
// 日ごとの予報や、東京地方より先に置いた伊豆諸島北部を読み違えるとわかるよう、どちらの天気も雪にする。
// 東京より先に置いた大島や、1 日を通した最高気温を読み違えるとわかるよう、それぞれ東京の日中の最高気温と違う値にする
const forecast = `<Report>
<Control>
<Title>府県天気予報（Ｒ１）</Title>
<Status>通常</Status>
</Control>
<Head>
<InfoKind>府県天気予報</InfoKind>
</Head>
<Body>
<MeteorologicalInfos type="区域予報">
<TimeSeriesInfo>
<TimeDefines>
<TimeDefine timeId="1">
<DateTime>2026-12-14T11:00:00+09:00</DateTime>
<Duration>PT13H</Duration>
<Name>今日</Name>
</TimeDefine>
</TimeDefines>
<Item>
<Kind>
<Property>
<Type>天気</Type>
<WeatherPart>
<jmx_eb:Weather refID="1" type="天気">雪</jmx_eb:Weather>
</WeatherPart>
</Property>
</Kind>
<Area>
<Name>東京地方</Name>
<Code>130010</Code>
</Area>
</Item>
</TimeSeriesInfo>
</MeteorologicalInfos>
<MeteorologicalInfos type="地点予報">
<TimeSeriesInfo>
<TimeDefines>
<TimeDefine timeId="1">
<DateTime>2026-12-14T09:00:00+09:00</DateTime>
<Duration>PT9H</Duration>
<Name>今日日中</Name>
</TimeDefine>
<TimeDefine timeId="2">
<DateTime>2026-12-14T00:00:00+09:00</DateTime>
<Duration>PT24H</Duration>
<Name>今日</Name>
</TimeDefine>
<TimeDefine timeId="3">
<DateTime>2026-12-15T00:00:00+09:00</DateTime>
<Duration>PT9H</Duration>
<Name>明日朝</Name>
</TimeDefine>
<TimeDefine timeId="4">
<DateTime>2026-12-15T09:00:00+09:00</DateTime>
<Duration>PT9H</Duration>
<Name>明日日中</Name>
</TimeDefine>
</TimeDefines>
<Item>
<Kind>
<Property>
<Type>日中の最高気温</Type>
<TemperaturePart>
<jmx_eb:Temperature description="１５度" refID="1" type="日中の最高気温" unit="度">15</jmx_eb:Temperature>
</TemperaturePart>
</Property>
<Property>
<Type>最高気温</Type>
<TemperaturePart>
<jmx_eb:Temperature description="１５度" refID="2" type="最高気温" unit="度">15</jmx_eb:Temperature>
</TemperaturePart>
</Property>
<Property>
<Type>朝の最低気温</Type>
<TemperaturePart>
<jmx_eb:Temperature description="８度" refID="3" type="朝の最低気温" unit="度">8</jmx_eb:Temperature>
</TemperaturePart>
</Property>
<Property>
<Type>日中の最高気温</Type>
<TemperaturePart>
<jmx_eb:Temperature description="１４度" refID="4" type="日中の最高気温" unit="度">14</jmx_eb:Temperature>
</TemperaturePart>
</Property>
</Kind>
<Station>
<Name>大島</Name>
<Code>44172</Code>
</Station>
</Item>
<Item>
<Kind>
<Property>
<Type>日中の最高気温</Type>
<TemperaturePart>
<jmx_eb:Temperature description="１０度" refID="1" type="日中の最高気温" unit="度">10</jmx_eb:Temperature>
</TemperaturePart>
</Property>
<Property>
<Type>最高気温</Type>
<TemperaturePart>
<jmx_eb:Temperature description="１１度" refID="2" type="最高気温" unit="度">11</jmx_eb:Temperature>
</TemperaturePart>
</Property>
<Property>
<Type>朝の最低気温</Type>
<TemperaturePart>
<jmx_eb:Temperature description="６度" refID="3" type="朝の最低気温" unit="度">6</jmx_eb:Temperature>
</TemperaturePart>
</Property>
<Property>
<Type>日中の最高気温</Type>
<TemperaturePart>
<jmx_eb:Temperature description="９度" refID="4" type="日中の最高気温" unit="度">9</jmx_eb:Temperature>
</TemperaturePart>
</Property>
</Kind>
<Station>
<Name>東京</Name>
<Code>44132</Code>
</Station>
</Item>
</TimeSeriesInfo>
</MeteorologicalInfos>
<MeteorologicalInfos type="区域予報">
<TimeSeriesInfo>
<TimeDefines>
<TimeDefine timeId="1">
<DateTime>2026-12-14T12:00:00+09:00</DateTime>
<Duration>PT3H</Duration>
</TimeDefine>
<TimeDefine timeId="2">
<DateTime>2026-12-14T15:00:00+09:00</DateTime>
<Duration>PT3H</Duration>
</TimeDefine>
<TimeDefine timeId="3">
<DateTime>2026-12-14T18:00:00+09:00</DateTime>
<Duration>PT3H</Duration>
</TimeDefine>
<TimeDefine timeId="4">
<DateTime>2026-12-14T21:00:00+09:00</DateTime>
<Duration>PT3H</Duration>
</TimeDefine>
<TimeDefine timeId="5">
<DateTime>2026-12-15T00:00:00+09:00</DateTime>
<Duration>PT3H</Duration>
</TimeDefine>
</TimeDefines>
<Item>
<Kind>
<Property>
<Type>３時間内卓越天気</Type>
<WeatherPart>
<jmx_eb:Weather refID="1" type="天気">雪</jmx_eb:Weather>
<jmx_eb:Weather refID="2" type="天気">雪</jmx_eb:Weather>
<jmx_eb:Weather refID="3" type="天気">雪</jmx_eb:Weather>
<jmx_eb:Weather refID="4" type="天気">雪</jmx_eb:Weather>
<jmx_eb:Weather refID="5" type="天気">雪</jmx_eb:Weather>
</WeatherPart>
</Property>
</Kind>
<Area>
<Name>伊豆諸島北部</Name>
<Code>130020</Code>
</Area>
</Item>
<Item>
<Kind>
<Property>
<Type>３時間内卓越天気</Type>
<WeatherPart>
<jmx_eb:Weather refID="1" type="天気">晴れ</jmx_eb:Weather>
<jmx_eb:Weather refID="2" type="天気">くもり</jmx_eb:Weather>
<jmx_eb:Weather refID="3" type="天気">雨</jmx_eb:Weather>
<jmx_eb:Weather refID="4" type="天気">雨または雪</jmx_eb:Weather>
<jmx_eb:Weather refID="5" type="天気">雪</jmx_eb:Weather>
</WeatherPart>
</Property>
</Kind>
<Area>
<Name>東京地方</Name>
<Code>130010</Code>
</Area>
</Item>
</TimeSeriesInfo>
</MeteorologicalInfos>
</Body>
</Report>
`,
  weathersAt = (times: readonly string[]): Weather[] =>
    times.map((time): Weather => weatherAt(forecast, Date.parse(time)));

test.describe("気象庁の電文の一覧", { tag: "@readme" }, (): void => {
  test("一覧から、東京都の府県天気予報で最新の電文を選ぶ", (): void => {
    const feed = `<feed>
<entry><link type="application/xml" href="https://www.data.jma.go.jp/developer/xml/data/20261214013800_0_VPFD60_130000.xml"/></entry>
<entry><link type="application/xml" href="https://www.data.jma.go.jp/developer/xml/data/20261214013700_0_VPFD51_140000.xml"/></entry>
<entry><link type="application/xml" href="https://www.data.jma.go.jp/developer/xml/data/20261214013700_0_VPFD51_130000.xml"/></entry>
<entry><link type="application/xml" href="https://www.data.jma.go.jp/developer/xml/data/20261213193818_0_VPFD51_130000.xml"/></entry>
</feed>`,
      newest = "https://www.data.jma.go.jp/developer/xml/data/20261214013700_0_VPFD51_130000.xml";
    expect.soft(latestForecast(feed)).toBe(newest);
  });

  test("一覧に東京都の府県天気予報がなければ、空文字を返す", (): void => {
    const feed = `<feed>
<entry><link type="application/xml" href="https://www.data.jma.go.jp/developer/xml/data/20261214013700_0_VPFD51_140000.xml"/></entry>
</feed>`;
    expect.soft([latestForecast(feed), latestForecast("")]).toStrictEqual(["", ""]);
  });
});

test.describe("府県天気予報の電文", { tag: "@readme" }, (): void => {
  test("東京地方の 3 時間ごとの天気を、時刻に合わせて読む", (): void => {
    const weathers = weathersAt([
      "2026-12-14T12:00:00+09:00",
      "2026-12-14T14:59:59+09:00",
      "2026-12-14T15:00:00+09:00",
      "2026-12-14T18:00:00+09:00",
      "2026-12-14T21:00:00+09:00",
      "2026-12-15T00:00:00+09:00",
      "2026-12-15T02:59:59+09:00",
    ]);
    expect
      .soft(weathers)
      .toStrictEqual(["clear", "clear", "cloudy", "rain", "sleet", "snow", "snow"]);
  });

  test("最初の区切りが始まる前は、3 時間以内に始まる区切りの天気を読む", (): void => {
    const weathers = weathersAt([
      "2026-12-14T09:00:00+09:00",
      "2026-12-14T09:00:01+09:00",
      "2026-12-14T11:59:59+09:00",
    ]);
    expect.soft(weathers).toStrictEqual(["unknown", "clear", "clear"]);
  });

  test("最後の区切りを過ぎると、天気はわからない", (): void => {
    expect.soft(weathersAt(["2026-12-15T03:00:00+09:00"])).toStrictEqual(["unknown"]);
  });

  test("訓練と試験の電文や、電文でない応答からは、天気を読まない", (): void => {
    const at = Date.parse("2026-12-14T12:00:00+09:00"),
      weathers = [
        weatherAt(forecast.replace("<Status>通常</Status>", "<Status>訓練</Status>"), at),
        weatherAt(forecast.replace("<Status>通常</Status>", "<Status>試験</Status>"), at),
        weatherAt("", at),
      ];
    expect.soft(weathers).toStrictEqual(["unknown", "unknown", "unknown"]);
  });

  test("5 種類のどれでもない天気は、わからないとして扱う", (): void => {
    const changed = forecast.replace(
      '<jmx_eb:Weather refID="1" type="天気">晴れ</jmx_eb:Weather>',
      '<jmx_eb:Weather refID="1" type="天気">晴れ時々くもり</jmx_eb:Weather>',
    );
    expect.soft(weatherAt(changed, Date.parse("2026-12-14T12:00:00+09:00"))).toBe("unknown");
  });
});

test.describe("府県天気予報の気温", { tag: "@readme" }, (): void => {
  test("東京の、日本時間で今日の朝の最低気温と日中の最高気温を読む", (): void => {
    const temperatures = [
      "2026-12-14T00:00:00+09:00",
      "2026-12-14T23:59:59+09:00",
      "2026-12-15T00:00:00+09:00",
      "2026-12-15T23:59:59+09:00",
      "2026-12-16T00:00:00+09:00",
    ].map((time): Omit<Conditions, "weather"> => temperaturesAt(forecast, Date.parse(time)));
    expect.soft(temperatures).toStrictEqual([
      { high: "10", low: "" },
      { high: "10", low: "" },
      { high: "9", low: "6" },
      { high: "9", low: "6" },
      { high: "", low: "" },
    ]);
  });

  test("訓練と試験の電文や、電文でない応答からは、気温を読まない", (): void => {
    const at = Date.parse("2026-12-15T12:00:00+09:00"),
      temperatures = [
        temperaturesAt(forecast.replace("<Status>通常</Status>", "<Status>訓練</Status>"), at),
        temperaturesAt(forecast.replace("<Status>通常</Status>", "<Status>試験</Status>"), at),
        temperaturesAt("", at),
      ];
    expect.soft(temperatures).toStrictEqual([
      { high: "", low: "" },
      { high: "", low: "" },
      { high: "", low: "" },
    ]);
  });

  test("氷点下の気温も読み、整数でない気温は予報にないとして扱う", (): void => {
    const at = Date.parse("2026-12-15T12:00:00+09:00"),
      temperatures = [
        temperaturesAt(forecast.replace('unit="度">6<', 'unit="度">-3<'), at),
        temperaturesAt(forecast.replace('unit="度">6<', 'unit="度">6度<'), at),
      ];
    expect.soft(temperatures).toStrictEqual([
      { high: "9", low: "-3" },
      { high: "9", low: "" },
    ]);
  });
});
