// 気象庁の府県天気予報（Ｒ１）の電文から、東京地方の地域時系列予報（3 時間ごとの天気）を読む。
// 電文の構成と値は、気象庁の解説資料「府県天気予報（Ｒ１）XML の解説」による
// https://xml.kishou.go.jp/tec_material.html

type Weather = "clear" | "cloudy" | "rain" | "sleet" | "snow" | "unknown";

interface Span {
  readonly id: string;
  readonly start: number;
}

const beforeQuote = (text: string): string => {
    const [value = ""] = text.split('"');
    return value;
  },
  between = (text: string, prefix: string, suffix: string): string => {
    const [, after = ""] = text.split(prefix),
      [inside = ""] = after.split(suffix);
    return inside;
  },
  // 東京都（130000）の府県天気予報（Ｒ１、VPFD51）の電文か。取り出した URL から取得するため、気象庁のものに限る
  isTokyoForecast = (link: string): boolean =>
    link.startsWith("https://www.data.jma.go.jp/developer/xml/data/") &&
    link.endsWith("_VPFD51_130000.xml"),
  // 地域時系列予報の天気は、この 5 種類のどれかになる
  kinds: ReadonlyMap<string, Weather> = new Map<string, Weather>([
    ["くもり", "cloudy"],
    ["晴れ", "clear"],
    ["雨", "rain"],
    ["雨または雪", "sleet"],
    ["雪", "snow"],
  ]),
  // 一覧（Atom）は新しい電文から並ぶため、最初に見つかったリンクが最新になる
  latestForecast = (feed: string): string => {
    const links = feed.split('href="').map((part): string => beforeQuote(part));
    return links.find((link): boolean => isTokyoForecast(link)) ?? "";
  },
  // 地域時系列予報は 3 時間（ミリ秒）ごとに区切る
  periodLength = 10_800_000,
  pick = (text: string, separator: string, marker: string): string =>
    text.split(separator).find((part): boolean => part.includes(marker)) ?? "",
  // 引数の at は UNIX 時間のミリ秒。at を含む 3 時間の天気を返す。
  // 発表の直後は最初の区切りが始まっていないため、3 時間以内に始まる区切りがあれば、その天気を返す
  weatherAt = (forecast: string, at: number): Weather => {
    // 訓練と試験の電文は、正規の情報として使えない
    if (!forecast.includes("<Status>通常</Status>")) {
      return "unknown";
    }
    const hourly = pick(forecast, "<TimeSeriesInfo>", "<Type>３時間内卓越天気</Type>"),
      // 東京地方の発表予報区のコード
      item = pick(hourly, "<Item>", "<Code>130010</Code>"),
      labels = new Map(
        item
          .split('<jmx_eb:Weather refID="')
          .map((part): [string, string] => [beforeQuote(part), between(part, '">', "<")]),
      ),
      [current = ""] = hourly
        .split('<TimeDefine timeId="')
        .map((part): Span => ({
          id: beforeQuote(part),
          start: Date.parse(between(part, "<DateTime>", "</DateTime>")),
        }))
        .filter(({ start }): boolean => start - periodLength < at && at < start + periodLength)
        .map(({ id }): string => id);
    return kinds.get(labels.get(current) ?? "") ?? "unknown";
  };

export type { Weather };

export { latestForecast, weatherAt };
