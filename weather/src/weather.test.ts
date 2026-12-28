import { reset } from "cloudflare:test";
import type { HttpHandler } from "msw";
import { HttpResponse, http } from "msw";
import { describe, expect, test } from "vitest";

import type { Conditions } from "./forecast.ts";
import type { Prefecture } from "./prefectures.ts";
import { network } from "./test-network.ts";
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
  // 東京都の 12 月 14 日 17 時の電文から、15 日の東京の気温を読むのに要る部分だけを残したもの
  bulletinTokyoEvening = `<Report>
<Control><Status>通常</Status></Control>
<Head><InfoKind>府県天気予報</InfoKind></Head>
<Body>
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
  bulletinTokyoEveningUrl =
    "https://www.data.jma.go.jp/developer/xml/data/20261214073508_0_VPFD51_130000.xml",
  // 東京都の 12 月 15 日 5 時の電文から、東京の気温を読むのに要る部分だけを残したもの。15 日の最低気温はない
  bulletinTokyoMorning = `<Report>
<Control><Status>通常</Status></Control>
<Head><InfoKind>府県天気予報</InfoKind></Head>
<Body>
<TimeSeriesInfo>
<TimeDefine timeId="1"><DateTime>2026-12-15T09:00:00+09:00</DateTime></TimeDefine>
<TimeDefine timeId="2"><DateTime>2026-12-16T00:00:00+09:00</DateTime></TimeDefine>
<Item><Type>日中の最高気温</Type>
<jmx_eb:Temperature refID="1" type="日中の最高気温" unit="度">10</jmx_eb:Temperature>
<jmx_eb:Temperature refID="2" type="朝の最低気温" unit="度">5</jmx_eb:Temperature>
<Code>44132</Code></Item>
</TimeSeriesInfo>
</Body>
</Report>`,
  bulletinTokyoMorningUrl =
    "https://www.data.jma.go.jp/developer/xml/data/20261214193507_0_VPFD51_130000.xml",
  // 東京都の 12 月 15 日 11 時の電文から、東京地方の天気と東京の気温を読むのに要る部分だけを残したもの。
  // 15 日の最低気温はなく、最高気温は 5 時の発表から変わっている
  bulletinTokyoNoon = `<Report>
<Control><Status>通常</Status></Control>
<Head><InfoKind>府県天気予報</InfoKind></Head>
<Body>
<TimeSeriesInfo>
<TimeDefine timeId="1"><DateTime>2026-12-15T12:00:00+09:00</DateTime></TimeDefine>
<Item><Type>３時間内卓越天気</Type><jmx_eb:Weather refID="1" type="天気">晴れ</jmx_eb:Weather><Code>130010</Code></Item>
</TimeSeriesInfo>
<TimeSeriesInfo>
<TimeDefine timeId="1"><DateTime>2026-12-15T09:00:00+09:00</DateTime></TimeDefine>
<TimeDefine timeId="2"><DateTime>2026-12-16T00:00:00+09:00</DateTime></TimeDefine>
<Item><Type>日中の最高気温</Type>
<jmx_eb:Temperature refID="1" type="日中の最高気温" unit="度">11</jmx_eb:Temperature>
<jmx_eb:Temperature refID="2" type="朝の最低気温" unit="度">5</jmx_eb:Temperature>
<Code>44132</Code></Item>
</TimeSeriesInfo>
</Body>
</Report>`,
  bulletinTokyoNoonUrl =
    "https://www.data.jma.go.jp/developer/xml/data/20261215013758_0_VPFD51_130000.xml",
  bulletinTokyoUrl =
    "https://www.data.jma.go.jp/developer/xml/data/20261215020000_0_VPFD51_130000.xml",
  feed = `<feed>
<entry><link type="application/xml" href="${bulletinTokyoUrl}"/></entry>
<entry><link type="application/xml" href="${bulletinSaitamaUrl}"/></entry>
</feed>`,
  // 東京都の 3 通の電文が、新しいものから並ぶ一覧
  feedTokyo = `<feed>
<entry><link type="application/xml" href="${bulletinTokyoNoonUrl}"/></entry>
<entry><link type="application/xml" href="${bulletinTokyoMorningUrl}"/></entry>
<entry><link type="application/xml" href="${bulletinTokyoEveningUrl}"/></entry>
</feed>`,
  feedUrl = "https://www.data.jma.go.jp/developer/xml/feed/regular_l.xml",
  // 今日の気温が、東京都の 3 通の電文に分かれているとき
  issued = {
    [bulletinTokyoEveningUrl]: bulletinTokyoEvening,
    [bulletinTokyoMorningUrl]: bulletinTokyoMorning,
    [bulletinTokyoNoonUrl]: bulletinTokyoNoon,
    [feedUrl]: feedTokyo,
  },
  // 引数の url から読んだ結果をキャッシュに残す時間を、Cache-Control の値で返す。何も残っていなければ空文字
  lifetimeOf = async (url: string): Promise<string> => {
    const cache = await caches.open("jma"),
      { headers } = (await cache.match(url)) ?? new Response("");
    return headers.get("Cache-Control") ?? "";
  },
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
  // 東京都の 3 通の電文のうち、最新のものしか読めないとき
  recentOnly = { [bulletinTokyoNoonUrl]: bulletinTokyoNoon, [feedUrl]: feedTokyo },
  saitama: Prefecture = { area: "110010", name: "Saitama", office: "110000", station: "43241" },
  // 引数の pages は、URL ごとに返す本文。pages にない気象庁の URL は、届かないものとして失敗させる。
  // あとから足した応答が先に使われるため、同じテストのなかで pages を変えて読み直せる
  serve = (pages: Readonly<Record<string, string>>): void => {
    network.use(
      ...Object.entries(pages).map(([url, body]): HttpHandler =>
        http.get(url, (): Response => new HttpResponse(body)),
      ),
      http.get("https://www.data.jma.go.jp/*", (): Response => HttpResponse.error()),
    );
  },
  tokyo: Prefecture = { area: "130010", name: "Tokyo", office: "130000", station: "44132" },
  // 気象庁の代わりに pages の本文を返すようにして、2026 年 12 月 15 日 12:30 の prefecture の天気と気温を読む
  weatherWith = async (
    pages: Readonly<Record<string, string>>,
    prefecture: Prefecture,
  ): Promise<Conditions> => {
    serve(pages);
    const conditions = await weatherIn(prefecture, Date.parse("2026-12-15T12:30:00+09:00"));
    return conditions;
  };

describe("気象庁から読む天気と気温", (): void => {
  test("都道府県ごとに、その予報区の電文から読む", async (): Promise<void> => {
    await reset();
    const readings = [await weatherWith(published, tokyo), await weatherWith(published, saitama)];

    expect(readings).toStrictEqual([
      { high: "10", low: "6", weather: "clear" },
      { high: "9", low: "4", weather: "cloudy" },
    ]);
  });

  test("今日の気温がそろうまで前の電文を読み、新しい電文の値を使う", async (): Promise<void> => {
    await reset();

    await expect(weatherWith(issued, tokyo)).resolves.toStrictEqual({
      high: "11",
      low: "6",
      weather: "clear",
    });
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

  test("前の電文に届かなければ、最新の電文にある気温だけを返す", async (): Promise<void> => {
    await reset();

    await expect(weatherWith(recentOnly, tokyo)).resolves.toStrictEqual({
      high: "11",
      low: "",
      weather: "clear",
    });
  });
});

describe("気象庁から読めなかったあとの読み直し", (): void => {
  test("読めなかった直後は、気象庁に届くようになっても取り直さない", async (): Promise<void> => {
    await reset();
    const readings = [await weatherWith(offline, tokyo), await weatherWith(published, tokyo)];

    expect(readings).toStrictEqual([
      { high: "", low: "", weather: "unknown" },
      { high: "", low: "", weather: "unknown" },
    ]);
  });

  test("電文でない応答は、読めなかったこととして 1 分だけ残す", async (): Promise<void> => {
    await reset();

    await expect(weatherWith(maintenance, tokyo)).resolves.toStrictEqual({
      high: "",
      low: "",
      weather: "unknown",
    });
    await expect(lifetimeOf(bulletinTokyoUrl)).resolves.toBe("max-age=60");
  });
});
