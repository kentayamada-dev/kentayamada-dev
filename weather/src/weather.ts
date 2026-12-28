import type { Conditions, Temperatures } from "./forecast.ts";
import { forecastLinks, officeForecasts, temperaturesAt, weatherAt } from "./forecast.ts";
import type { Prefecture } from "./prefectures.ts";

type Load = (url: string) => Promise<string>;

// 予報区の最新の電文（text）と、それより前に出た電文の URL（older、新しいものから順）
interface Report {
  readonly older: readonly string[];
  readonly text: string;
}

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
  expiring = (text: string, seconds: number): Response =>
    new Response(text, { headers: { "Cache-Control": `max-age=${String(seconds)}` } }),
  // 読めなかったことを表す、電文や一覧の代わりに残す目印。空文字は、何も残っていないことを表す
  failure = "failure",
  // 気象庁から読めないあいだ、画像のリクエストごとに取りに行って待たせないよう、読めなかったことを 1 分（秒）残す。
  // 長くすると、一度の失敗で天気のない画像が続く
  failureSeconds = 60,
  // 一覧は数日分で数 MB あり、すべてを読むと Worker の CPU 時間がかさむため、先頭の 1 MiB だけを取る。夜は 31 時間ほど前に出た前日 17 時の電文まで要り、
  // 2026 年 12 月に見た一覧では、1 MiB に 40 時間ほどの電文と、56 の予報区すべての電文が入っていた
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
    const cache = await caches.open(cacheName);
    try {
      const text = await load(url);
      await cache.put(url, expiring(text, seconds));
      return text;
    } catch (error) {
      await cache.put(url, expiring(failure, failureSeconds));
      throw new Error(`${url} を読めなかった`, { cause: error });
    }
  },
  otherwise = (value: string, fallback: string): string => {
    if (value === "") {
      return fallback;
    }
    return value;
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
    if (stored === failure) {
      throw new Error(`${url} は読めなかったばかりのため、取り直さない`);
    }
    return stored;
  },
  reportFor = async (office: string): Promise<Report> => {
    const feed = await remember(feedUrl, feedSeconds, findForecasts),
      [latest = "", ...older] = officeForecasts(feed, office);
    if (latest === "") {
      throw new Error(`一覧の先頭に、予報区 ${office} の府県天気予報がない`);
    }
    return { older, text: await remember(latest, forecastSeconds, readForecast) };
  },
  // 2026 年 12 月に見た電文では、今日の最低気温は前日の発表にしかなく、17 時の発表には今日の気温がどちらもなかった。
  // そのため、今日の値がそろうまで古い電文をさかのぼる。最高気温は当日 11 時の発表で変わることがあるため、新しい電文の値を使う
  temperaturesFrom = async (
    urls: readonly string[],
    readToday: (forecast: string) => Temperatures,
    found: Temperatures,
  ): Promise<Temperatures> => {
    const [url = "", ...older] = urls;
    if (url !== "" && (found.high === "" || found.low === "")) {
      // 古い電文を読めなくても、それまでに読めた気温で画像を描くため、取得の失敗も結果として受け取る
      const [reading] = await Promise.allSettled([remember(url, forecastSeconds, readForecast)]);
      if (reading.status === "fulfilled") {
        const { high, low } = readToday(reading.value);
        return temperaturesFrom(older, readToday, {
          high: otherwise(found.high, high),
          low: otherwise(found.low, low),
        });
      }
    }
    return found;
  },
  // 引数の at は、UNIX 時間のミリ秒
  toConditions = async (
    { older, text }: Report,
    { area, station }: Prefecture,
    at: number,
  ): Promise<Conditions> => {
    const readToday = (forecast: string): Temperatures => temperaturesAt(forecast, at, station),
      { high, low } = await temperaturesFrom(older, readToday, readToday(text));
    return { high, low, weather: weatherAt(text, at, area) };
  },
  // 引数の at は、UNIX 時間のミリ秒
  weatherIn = async (prefecture: Prefecture, at: number): Promise<Conditions> => {
    // 予報を読めなくても、時間帯で描いた画像は返すため、取得の失敗も結果として受け取る
    const [reading] = await Promise.allSettled([reportFor(prefecture.office)]);
    if (reading.status === "fulfilled") {
      return toConditions(reading.value, prefecture, at);
    }
    return { high: "", low: "", weather: "unknown" };
  };

export { weatherIn };
