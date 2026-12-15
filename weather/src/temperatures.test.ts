import { describe, expect, test } from "vitest";

import type { Conditions } from "./forecast.ts";
import { temperaturesAt } from "./forecast.ts";

type Temperatures = Omit<Conditions, "weather">;

// 府県天気予報（Ｒ１）の電文から、気温を読むのに要る部分を残したもの。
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
</Body>
</Report>
`;

describe("府県天気予報の気温", (): void => {
  test("東京の、日本時間で今日の朝の最低気温と日中の最高気温を読む", (): void => {
    const temperatures = [
      "2026-12-14T00:00:00+09:00",
      "2026-12-14T23:59:59+09:00",
      "2026-12-15T00:00:00+09:00",
      "2026-12-15T23:59:59+09:00",
      "2026-12-16T00:00:00+09:00",
    ].map((time): Temperatures => temperaturesAt(forecast, Date.parse(time), "44132"));

    expect(temperatures).toStrictEqual([
      { high: "10", low: "" },
      { high: "10", low: "" },
      { high: "9", low: "6" },
      { high: "9", low: "6" },
      { high: "", low: "" },
    ]);
  });

  test("引数のコードの地点の気温を読み、電文にない地点の気温は予報にないとして扱う", (): void => {
    const at = Date.parse("2026-12-15T12:00:00+09:00"),
      codes = ["44132", "44172", "44263"],
      temperatures = codes.map((code): Temperatures => temperaturesAt(forecast, at, code));

    expect(temperatures).toStrictEqual([
      { high: "9", low: "6" },
      { high: "14", low: "8" },
      { high: "", low: "" },
    ]);
  });
});

describe("府県天気予報から読まない気温", (): void => {
  test("訓練と試験の電文や、電文でない応答からは、気温を読まない", (): void => {
    const at = Date.parse("2026-12-15T12:00:00+09:00"),
      responses = [
        forecast.replace("<Status>通常</Status>", "<Status>訓練</Status>"),
        forecast.replace("<Status>通常</Status>", "<Status>試験</Status>"),
        "",
      ],
      temperatures = responses.map((text): Temperatures => temperaturesAt(text, at, "44132"));

    expect(temperatures).toStrictEqual([
      { high: "", low: "" },
      { high: "", low: "" },
      { high: "", low: "" },
    ]);
  });

  test("氷点下の気温も読み、整数でない気温は予報にないとして扱う", (): void => {
    const at = Date.parse("2026-12-15T12:00:00+09:00"),
      temperatures = [
        temperaturesAt(forecast.replace('unit="度">6<', 'unit="度">-3<'), at, "44132"),
        temperaturesAt(forecast.replace('unit="度">6<', 'unit="度">6度<'), at, "44132"),
      ];

    expect(temperatures).toStrictEqual([
      { high: "9", low: "-3" },
      { high: "9", low: "" },
    ]);
  });
});
