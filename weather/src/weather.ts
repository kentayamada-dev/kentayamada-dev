import type { Conditions } from "./forecast.ts";
import { forecastLinks, latestForecast, temperaturesAt, weatherAt } from "./forecast.ts";
import type { Prefecture } from "./prefectures.ts";

type Load = (url: string) => Promise<string>;

// 取り出した値は、取り出し元の URL をキーにして、Worker が動いたデータセンターのキャッシュに残す
// https://developers.cloudflare.com/workers/runtime-apis/cache/
const cacheName = "jma",
  // 気象庁の応答が遅くても画像を返せるよう、待つのは 3 秒（ミリ秒）まで
  deadline = 3000,
  download = async (url: string, headers: Readonly<Record<string, string>>): Promise<string> => {
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(deadline) });
    // 失敗した応答を、電文の代わりにキャッシュへ残さないため
    if (!response.ok) {
      throw new Error(`${url} の取得に失敗した: ${String(response.status)}`);
    }
    return response.text();
  },
  // 一覧は数日分で数 MB あり、すべてを読むと Worker の CPU 時間がかさむため、先頭の 1 MiB だけを取る。
  // 府県天気予報は予報区ごとに 1 日 3 回出て、2026 年 12 月に見た一覧では、1 MiB に 1 日半ほどの電文と、56 の予報区すべての電文が入っていた
  feedRange = "bytes=0-1048575",
  // 一覧は毎時の更新のため、一覧から取り出した電文の URL を 10 分（秒）残す
  feedSeconds = 600,
  // 気象庁の XML 電文の一覧（定時・長期）。毎時更新し、新しい電文から並ぶ
  // https://xml.kishou.go.jp/xmlpull.html
  feedUrl = "https://www.data.jma.go.jp/developer/xml/feed/regular_l.xml",
  // どの都道府県の画像でも、一覧を 1 回取れば済むよう、すべての予報区の電文の URL を取り出して残す
  findForecasts = async (url: string): Promise<string> => {
    const links = forecastLinks(await download(url, { Range: feedRange }));
    if (links === "") {
      throw new Error(`${url} の先頭に、府県天気予報がない`);
    }
    return links;
  },
  // 電文は発表のたびに別の URL になり、中身は変わらないため、2 日（秒）残す。
  // 気象庁は、一度取得したファイルを再び取得しないよう求めている
  // https://xml.kishou.go.jp/xmlpull.html
  forecastSeconds = 172_800,
  keep = async (url: string, seconds: number, load: Load): Promise<string> => {
    const [cache, text] = await Promise.all([caches.open(cacheName), load(url)]);
    await cache.put(
      url,
      new Response(text, { headers: { "Cache-Control": `max-age=${String(seconds)}` } }),
    );
    return text;
  },
  readForecast = async (url: string): Promise<string> => {
    const text = await download(url, {});
    // 200 でも、メンテナンスのページなど電文でない応答を、キャッシュへ残さないため
    if (!text.includes("<InfoKind>府県天気予報</InfoKind>")) {
      throw new Error(`${url} は府県天気予報の電文でない`);
    }
    return text;
  },
  remember = async (url: string, seconds: number, load: Load): Promise<string> => {
    const cache = await caches.open(cacheName),
      stored = await ((await cache.match(url)) ?? new Response("")).text();
    if (stored === "") {
      return keep(url, seconds, load);
    }
    return stored;
  },
  reportFor = async (office: string): Promise<string> => {
    const found = latestForecast(await remember(feedUrl, feedSeconds, findForecasts), office);
    if (found === "") {
      throw new Error(`一覧の先頭に、予報区 ${office} の府県天気予報がない`);
    }
    return keep(found, forecastSeconds, readForecast);
  },
  // 引数の at は、UNIX 時間のミリ秒
  weatherIn = async ({ area, office, station }: Prefecture, at: number): Promise<Conditions> => {
    // 予報を読めなくても、時間帯で描いた画像は返すため、取得の失敗も結果として受け取る
    const [reading] = await Promise.allSettled([reportFor(office)]);
    if (reading.status === "fulfilled") {
      const { high, low } = temperaturesAt(reading.value, at, station);
      return { high: low, low: high, weather: weatherAt(reading.value, at, area) };
    }
    return { high: "", low: "", weather: "cloudy" };
  };

export { weatherIn };
