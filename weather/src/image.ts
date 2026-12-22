import type { Conditions, Weather } from "./forecast.ts";
import { japanTime } from "./japan-time.ts";
import { moonPhase } from "./moon.ts";
import type { Slot } from "./sky.ts";
import { weatherSky } from "./sky.ts";

// 予報になかった気温は、0 度と取り違えないよう、ダッシュで書く
const degrees = (value: string): string => {
    if (value === "") {
      return "—";
    }
    return `${value}℃`;
  },
  // 日本時間で、この時刻（時）から次の時間帯に変わる
  fromAfternoon = 11,
  fromEvening = 17,
  fromMorning = 5,
  fromNight = 20,
  hourSlot = (hour: number): Slot => {
    if (hour < fromMorning || hour >= fromNight) {
      return "night";
    }
    if (hour < fromAfternoon) {
      return "morning";
    }
    if (hour < fromEvening) {
      return "afternoon";
    }
    return "evening";
  },
  // 空の絵に添える、訪れた人への一言。描いた空と合うよう天気に触れ、季節や予報の言葉は書かない。
  // 予報を読めないときは、晴れと取り違えないよう天気に触れない
  phrases: Readonly<Record<Weather, Readonly<Record<Slot, string>>>> = {
    clear: {
      afternoon: "Soft sunlight. Stay a while.",
      evening: "A calm sunset. Glad you came.",
      morning: "Clear skies. Good morning.",
      night: "Stars are out. Rest easy.",
    },
    cloudy: {
      afternoon: "Soft clouds. Stay a while.",
      evening: "Clouds at dusk. Glad you came.",
      morning: "Clouds drift by. Take it slow.",
      night: "No stars tonight. Rest easy.",
    },
    rain: {
      afternoon: "Rain outside. Stay a while.",
      evening: "Evening rain. Rest a while.",
      morning: "A rainy start. Glad you came.",
      night: "Soft rain tonight. Rest easy.",
    },
    sleet: {
      afternoon: "Sleet falls. Take your time.",
      evening: "A raw evening. Glad you came.",
      morning: "Sleet outside. Stay warm.",
      night: "Sleet tonight. Stay warm.",
    },
    snow: {
      afternoon: "Falling snow. Stay a while.",
      evening: "Snowfall tonight. Stay warm.",
      morning: "Fresh snow. Good morning.",
      night: "Snow falls softly. Rest easy.",
    },
    unknown: {
      afternoon: "Glad you stopped by.",
      evening: "Rest a while this evening.",
      morning: "A fresh start. Glad you came.",
      night: "The night is calm. Welcome.",
    },
  },
  // 日本時間で今日の気温が、どちらも予報になければ、場所だけを書く。
  // 最高・最低のラベルを書かないため、tenki.jp などの天気予報サイトと同じく、最高気温を先に書く
  place = (name: string, { high, low }: Conditions): string => {
    if (high === "" && low === "") {
      return name;
    }
    return `${name} · ${degrees(low)} / ${degrees(high)}`;
  },
  // 引数の at は UNIX 時間のミリ秒、name は右下に書く場所の名前
  weatherImage = (at: number, name: string, conditions: Conditions): string => {
    const { weather } = conditions,
      slot = hourSlot(japanTime(at).getUTCHours()),
      {
        [weather]: { [slot]: words },
      } = phrases;
    // 明るい空や雲に重なっても白い文字が読めるよう、暗い文字を下に重ねて影にする。
    // Safari は img に埋め込んだ SVG のフィルターをぼかして描くため、影にフィルターを使わない https://bugs.webkit.org/show_bug.cgi?id=325131
    // 切り抜きの角は、3 次ベジェの制御点を 2 つとも頂点に置き、辺とつながる点の曲率を 0 にしている（G2 連続）。
    // 文字の位置を変えるときは、sky.ts と moon.ts で描く太陽・月に重ならないかを、描いて確かめる
    return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="200" viewBox="0 0 800 200" role="img" aria-labelledby="title">
<title id="title">${words}</title>
<defs>
<clipPath id="frame"><path d="M0 38C0 0 0 0 38 0H762C800 0 800 0 800 38V162C800 200 800 200 762 200H38C0 200 0 200 0 162Z"/></clipPath>
<text id="words" x="40" y="113" font-size="36">${words}</text>
<text id="place" x="760" y="176" font-size="16" font-weight="500" text-anchor="end">${place(name, conditions)}</text>
</defs>
<style>
text { font-family: system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif; font-weight: 600; }
.shade { fill: #000000; fill-opacity: 0.3; stroke: #000000; stroke-opacity: 0.12; stroke-width: 3; stroke-linejoin: round; }
</style>
<g clip-path="url(#frame)">
${weatherSky(weather, slot, moonPhase(at))}
</g>
<use href="#words" y="1" class="shade"/>
<use href="#words" fill="#ffffff"/>
<use href="#place" y="1" class="shade"/>
<use href="#place" fill="#ffffff" fill-opacity="0.8"/>
</svg>
`;
  };

export { weatherImage };
