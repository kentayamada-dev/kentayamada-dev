import { describe, expect, test } from "vitest";

import type { Weather } from "./forecast.ts";
import { forecastLinks, officeForecasts, weatherAt } from "./forecast.ts";

// 府県天気予報（Ｒ１）の電文から、読むのに要る部分を残したもの。
// 日ごとの予報や、東京地方より先に置いた伊豆諸島北部を読み違えるとわかるよう、どちらの天気も雪にする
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
  // 東京地方の、times の時刻ごとの天気を読む
  weathersAt = (times: readonly string[]): Weather[] =>
    times.map((time): Weather => weatherAt(forecast, Date.parse(time), "130010"));

describe("気象庁の電文の一覧", (): void => {
  test("一覧から、予報区ごとに府県天気予報の電文を、新しいものから順に選ぶ", (): void => {
    const links = forecastLinks(`<feed>
<entry><link type="application/xml" href="https://www.data.jma.go.jp/developer/xml/data/20261214013800_0_VPFD60_130000.xml"/></entry>
<entry><link type="application/xml" href="https://www.data.jma.go.jp/developer/xml/data/20261214013700_0_VPFD51_140000.xml"/></entry>
<entry><link type="application/xml" href="https://www.data.jma.go.jp/developer/xml/data/20261214013700_0_VPFD51_130000.xml"/></entry>
<entry><link type="application/xml" href="https://www.data.jma.go.jp/developer/xml/data/20261213193818_0_VPFD51_130000.xml"/></entry>
<entry><link type="application/xml" href="https://example.com/developer/xml/data/20261214013700_0_VPFD51_110000.xml"/></entry>
</feed>`),
      officeUrls = ["130000", "140000", "110000"].map((code): readonly string[] =>
        officeForecasts(links, code),
      );

    expect(officeUrls).toStrictEqual([
      [
        "https://www.data.jma.go.jp/developer/xml/data/20261214013700_0_VPFD51_130000.xml",
        "https://www.data.jma.go.jp/developer/xml/data/20261213193818_0_VPFD51_130000.xml",
      ],
      ["https://www.data.jma.go.jp/developer/xml/data/20261214013700_0_VPFD51_140000.xml"],
      [],
    ]);
  });

  test("一覧に府県天気予報がなければ、電文の URL を返さない", (): void => {
    const feed = `<feed>
<entry><link type="application/xml" href="https://www.data.jma.go.jp/developer/xml/data/20261214013800_0_VPFD60_130000.xml"/></entry>
</feed>`,
      links = forecastLinks(feed);

    expect([links, forecastLinks("")]).toStrictEqual(["", ""]);
    expect(officeForecasts(links, "130000")).toStrictEqual([]);
  });
});

describe("府県天気予報の 3 時間ごとの天気", (): void => {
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

    expect(weathers).toStrictEqual(["unknown", "clear", "clear"]);
  });

  test("最後の区切りを過ぎると、天気はわからない", (): void => {
    expect(weathersAt(["2026-12-15T03:00:00+09:00"])).toStrictEqual(["unknown"]);
  });
});

describe("府県天気予報から天気を読む地域と電文", (): void => {
  test("引数のコードの地域の天気を読み、電文にない地域の天気はわからない", (): void => {
    const areas = ["130010", "130020", "130030"],
      at = Date.parse("2026-12-14T12:00:00+09:00"),
      weathers = areas.map((area): Weather => weatherAt(forecast, at, area));

    expect(weathers).toStrictEqual(["clear", "snow", "unknown"]);
  });

  test("訓練と試験の電文や、電文でない応答からは、天気を読まない", (): void => {
    const area = "130010",
      at = Date.parse("2026-12-14T12:00:00+09:00"),
      weathers = [
        weatherAt(forecast.replace("<Status>通常</Status>", "<Status>訓練</Status>"), at, area),
        weatherAt(forecast.replace("<Status>通常</Status>", "<Status>試験</Status>"), at, area),
        weatherAt("", at, area),
      ];

    expect(weathers).toStrictEqual(["unknown", "unknown", "unknown"]);
  });

  test("5 種類のどれでもない天気は、わからないとして扱う", (): void => {
    const changed = forecast.replace(
      '<jmx_eb:Weather refID="1" type="天気">晴れ</jmx_eb:Weather>',
      '<jmx_eb:Weather refID="1" type="天気">晴れ時々くもり</jmx_eb:Weather>',
    );

    expect(weatherAt(changed, Date.parse("2026-12-14T12:00:00+09:00"), "130010")).toBe("unknown");
  });
});
