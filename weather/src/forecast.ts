// 気象庁の府県天気予報（Ｒ１）の電文から、地域の地域時系列予報（3 時間ごとの天気）と、
// 地点の地点予報（朝の最低気温と日中の最高気温）を読む。
// 電文の構成と値は、気象庁の解説資料「府県天気予報（Ｒ１）XML の解説」による
// https://xml.kishou.go.jp/tec_material.html

import { japanTime } from "./japan-time.ts";

type Weather = "clear" | "cloudy" | "rain" | "sleet" | "snow" | "unknown";

// 気温は、予報になければ空文字にする
interface Conditions {
  readonly high: string;
  readonly low: string;
  readonly weather: Weather;
}

type Temperatures = Omit<Conditions, "weather">;

interface Reading {
  readonly day: string;
  readonly kind: string;
  readonly value: string;
}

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
  // 気温は、整数の度だけを受け付ける。SVG にそのまま書くため、ほかの文字を通さない
  celsius = /^-?\d+$/v,
  degreesOf = (readings: readonly Reading[], type: string): string => {
    const { value } = readings.find(({ kind }): boolean => kind === type) ?? { value: "" };
    if (celsius.test(value)) {
      return value;
    }
    return "";
  },
  // 府県天気予報（Ｒ１、VPFD51）の電文の URL の末尾。数字は、電文を出す予報区のコード
  forecastFile = /_VPFD51_\d{6}\.xml$/v,
  // 府県天気予報の電文の URL か。取り出した URL から取得するため、気象庁のものに限る
  forecastLink = (link: string): boolean =>
    link.startsWith("https://www.data.jma.go.jp/developer/xml/data/") && forecastFile.test(link),
  // 一覧から、府県天気予報の電文の URL を、一覧に並んだ順に改行で区切って返す
  forecastLinks = (feed: string): string => {
    const links = feed.split('href="').map((part): string => beforeQuote(part));
    return links.filter((link): boolean => forecastLink(link)).join("\n");
  },
  // 地域時系列予報の天気は、この 5 種類のどれかになる
  kinds: ReadonlyMap<string, Weather> = new Map<string, Weather>([
    ["くもり", "cloudy"],
    ["晴れ", "clear"],
    ["雨", "rain"],
    ["雨または雪", "sleet"],
    ["雪", "snow"],
  ]),
  // 引数の links は forecastLinks が返したもの。office の予報区の電文の URL を、新しいものから順に返す。
  // 一覧（Atom）は新しい電文から並ぶため、並んだ順のままにする
  officeForecasts = (links: string, office: string): readonly string[] => {
    const file = `_VPFD51_${office}.xml`;
    return links.split("\n").filter((link): boolean => link === "" || link.endsWith(file));
  },
  // 地域時系列予報は 3 時間（ミリ秒）ごとに区切る
  periodLength = 10_800_000,
  pick = (text: string, separator: string, marker: string): string =>
    text.split(separator).find((part): boolean => part.includes(marker)) ?? "",
  // 訓練と試験の電文は、正規の情報として使えない
  regular = (forecast: string): boolean => forecast.includes("<Status>通常</Status>"),
  // 引数の at は UNIX 時間のミリ秒。station の地点予報から、at と同じ日（日本時間）の朝の最低気温と日中の最高気温を読む
  temperaturesAt = (forecast: string, at: number, station: string): Temperatures => {
    if (!regular(forecast)) {
      return { high: "", low: "" };
    }
    const daily = pick(forecast, "<TimeSeriesInfo>", "<Type>日中の最高気温</Type>"),
      // 電文の日時は日本時間（+09:00）で書かれるため、日付の部分が日本時間の日付になる
      days = new Map(
        daily
          .split('<TimeDefine timeId="')
          .map((part): [string, string] => [beforeQuote(part), between(part, "<DateTime>", "T")]),
      ),
      item = pick(daily, "<Item>", `<Code>${station}</Code>`),
      [today = ""] = japanTime(at).toISOString().split("T"),
      readings = item
        .split("<jmx_eb:Temperature ")
        .map((part): Reading => ({
          day: days.get(between(part, 'refID="', '"')) ?? "",
          kind: between(part, 'type="', '"'),
          value: between(part, '">', "<"),
        }))
        .filter(({ day }): boolean => day === today);
    return {
      high: degreesOf(readings, "日中の最高気温"),
      low: degreesOf(readings, "朝の最低気温"),
    };
  },
  // 引数の at は UNIX 時間のミリ秒。area の地域の、at を含む 3 時間の天気を返す。
  // 発表の直後は最初の区切りが始まっていないため、3 時間以内に始まる区切りがあれば、その天気を返す
  weatherAt = (forecast: string, at: number, area: string): Weather => {
    if (!regular(forecast)) {
      return "unknown";
    }
    const hourly = pick(forecast, "<TimeSeriesInfo>", "<Type>３時間内卓越天気</Type>"),
      item = pick(hourly, "<Item>", `<Code>${area}</Code>`),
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
        .map(({ id }): string => id),
      [latest = ""] = [...labels.values()].toReversed();
    if (current === "" && Date.parse(between(hourly, "<DateTime>", "</DateTime>")) < at) {
      return kinds.get(latest) ?? "unknown";
    }
    return kinds.get(labels.get(current) ?? "") ?? "unknown";
  };

export type { Conditions, Temperatures, Weather };

export { forecastLinks, officeForecasts, temperaturesAt, weatherAt };
