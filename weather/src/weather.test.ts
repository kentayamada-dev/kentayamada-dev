import { reset } from "cloudflare:test";
import { describe, expect, test, vi } from "vitest";

import type { Conditions } from "./forecast.ts";
import type { Prefecture } from "./prefectures.ts";
import { weatherIn } from "./weather.ts";

// 埼玉県の府県天気予報（Ｒ１）の電文から、2026 年 12 月 15 日の南部の天気と、さいたまの気温を読むのに要る部分だけを残したもの
const bulletinSaitama = `<Report>
<Control><Status>通常</Status></Control>
<Head><InfoKind>府県天気予報</InfoKind></Head>
<Body>
<TimeSeriesInfo>
<TimeDefine timeId="1"><DateTime>2026-12-15T12:00:00+09:00</DateTime></TimeDefine>
<Item><Type>３時間内卓越天気</Type><jmx_eb:Weather refID="1" type="天気">くもり</jmx_eb:Weather><Code>110010</Code></Item>
</TimeSeriesInfo>
<TimeSeriesInfo>
<TimeDefine timeId="1"><DateTime>2026-12-15T00:00:00+09:00</DateTime></TimeDefine>
<TimeDefine timeId="2"><DateTime>2026-12-15T09:00:00+09:00</DateTime></TimeDefine>
<Item><Type>日中の最高気温</Type>
<jmx_eb:Temperature refID="1" type="朝の最低気温" unit="度">4</jmx_eb:Temperature>
<jmx_eb:Temperature refID="2" type="日中の最高気温" unit="度">9</jmx_eb:Temperature>
<Code>43241</Code></Item>
</TimeSeriesInfo>
</Body>
</Report>`,
  bulletinSaitamaUrl =
    "https://www.data.jma.go.jp/developer/xml/data/20261215020000_0_VPFD51_110000.xml",
  // 東京都の府県天気予報（Ｒ１）の電文から、2026 年 12 月 15 日の東京地方の天気と、東京の気温を読むのに要る部分だけを残したもの
  bulletinTokyo = `<Report>
<Control><Status>通常</Status></Control>
<Head><InfoKind>府県天気予報</InfoKind></Head>
<Body>
<TimeSeriesInfo>
<TimeDefine timeId="1"><DateTime>2026-12-15T12:00:00+09:00</DateTime></TimeDefine>
<Item><Type>３時間内卓越天気</Type><jmx_eb:Weather refID="1" type="天気">晴れ</jmx_eb:Weather><Code>130010</Code></Item>
</TimeSeriesInfo>
<TimeSeriesInfo>
<TimeDefine timeId="1"><DateTime>2026-12-15T00:00:00+09:00</DateTime></TimeDefine>
<TimeDefine timeId="2"><DateTime>2026-12-15T09:00:00+09:00</DateTime></TimeDefine>
<Item><Type>日中の最高気温</Type>
<jmx_eb:Temperature refID="1" type="朝の最低気温" unit="度">6</jmx_eb:Temperature>
<jmx_eb:Temperature refID="2" type="日中の最高気温" unit="度">10</jmx_eb:Temperature>
<Code>44132</Code></Item>
</TimeSeriesInfo>
</Body>
</Report>`,
  bulletinTokyoUrl =
    "https://www.data.jma.go.jp/developer/xml/data/20261215020000_0_VPFD51_130000.xml",
  feed = `<feed>
<entry><link type="application/xml" href="${bulletinTokyoUrl}"/></entry>
<entry><link type="application/xml" href="${bulletinSaitamaUrl}"/></entry>
</feed>`,
  feedUrl = "https://www.data.jma.go.jp/developer/xml/feed/regular_l.xml",
  // 東京都の電文の URL に、電文でないページが返るとき
  maintenance = { [bulletinTokyoUrl]: "<html>メンテナンス中</html>", [feedUrl]: feed },
  // 気象庁に届かないとき
  offline = {},
  // 一覧と電文を読めるとき
  published = {
    [bulletinSaitamaUrl]: bulletinSaitama,
    [bulletinTokyoUrl]: bulletinTokyo,
    [feedUrl]: feed,
  },
  saitama: Prefecture = { area: "110010", name: "Saitama", office: "110000", station: "43241" },
  // 引数の pages は、URL ごとに返す本文。返す関数は、pages にある URL には本文を返し、ほかの URL には、届かないものとして失敗する
  serve = (pages: Readonly<Record<string, string>>): ((url: string) => Promise<Response>) => {
    const bodies = new Map(Object.entries(pages)),
      // 代わりに置く fetch と同じく Promise を返すが、待つ処理がなく、async にすると await のない async 関数として報告されるため、async にしない
      // oxlint-disable-next-line typescript/promise-function-async
      reply = (url: string): Promise<Response> => {
        if (!bodies.has(url)) {
          return Promise.reject(new TypeError(url));
        }
        return Promise.resolve(new Response(bodies.get(url)));
      };
    return reply;
  },
  tokyo: Prefecture = { area: "130010", name: "Tokyo", office: "130000", station: "44132" },
  // 気象庁の代わりに pages の本文を返すようにして、2026 年 12 月 15 日 12:30 の prefecture の天気と気温を読む
  weatherWith = async (
    pages: Readonly<Record<string, string>>,
    prefecture: Prefecture,
  ): Promise<Conditions> => {
    vi.stubGlobal("fetch", serve(pages));
    const conditions = await weatherIn(prefecture, Date.parse("2026-12-15T12:30:00+09:00"));
    return conditions;
  };

describe("気象庁から読む天気と気温", (): void => {
  test("予報を読めたら、天気と今日の気温を返す", async (): Promise<void> => {
    await reset();

    await expect(weatherWith(published, tokyo)).resolves.toStrictEqual({
      high: "10",
      low: "6",
      weather: "clear",
    });
  });

  test("都道府県ごとに、その予報区の電文から読む", async (): Promise<void> => {
    await reset();
    const readings = [await weatherWith(published, tokyo), await weatherWith(published, saitama)];

    expect(readings).toStrictEqual([
      { high: "10", low: "6", weather: "clear" },
      { high: "9", low: "4", weather: "cloudy" },
    ]);
  });
});

describe("気象庁から読めないときの天気と気温", (): void => {
  test("気象庁に届かなければ、天気も気温もないものとして返す", async (): Promise<void> => {
    await reset();

    await expect(weatherWith(offline, tokyo)).resolves.toStrictEqual({
      high: "",
      low: "",
      weather: "unknown",
    });
  });

  test("一度読んだ予報は、気象庁に届かなくなっても使う", async (): Promise<void> => {
    await reset();
    await weatherWith(published, tokyo);

    await expect(weatherWith(offline, tokyo)).resolves.toStrictEqual({
      high: "10",
      low: "6",
      weather: "clear",
    });
  });

  test("電文でない応答は残さず、次に読むときに取り直す", async (): Promise<void> => {
    await reset();
    const readings = [await weatherWith(maintenance, tokyo), await weatherWith(published, tokyo)];

    expect(readings).toStrictEqual([
      { high: "", low: "", weather: "unknown" },
      { high: "10", low: "6", weather: "clear" },
    ]);
  });
});
