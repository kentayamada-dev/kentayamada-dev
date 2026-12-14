import type { Slot } from "@/readme-sky.ts";
import { weatherSky } from "@/readme-sky.ts";
import type { Weather } from "@/tokyo-forecast.ts";

// 日本時間で、この時刻（時）から次の時間帯に変わる
const fromAfternoon = 11,
  fromEvening = 17,
  fromMorning = 5,
  fromNight = 20,
  greetings: Readonly<Record<Slot, string>> = {
    afternoon: "Good afternoon",
    evening: "Good evening",
    morning: "Good morning",
    night: "Up late?",
  },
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
  // 日本時間は夏時間がなく、UTC より 1 年中 9 時間（ミリ秒）進んでいる
  japanOffset = 32_400_000,
  // 引数の at は、UNIX 時間のミリ秒
  readmeHeader = (at: number, weather: Weather): string => {
    const slot = hourSlot(new Date(at + japanOffset).getUTCHours()),
      { [slot]: greeting } = greetings;
    // 明るい空や雲に重なっても白い文字が読めるよう、文字に影を付ける
    return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="200" viewBox="0 0 800 200" role="img" aria-labelledby="title">
<title id="title">${greeting}</title>
<defs>
<clipPath id="frame"><rect width="800" height="200" rx="16"/></clipPath>
<filter id="lift" x="-5%" y="-40%" width="110%" height="180%"><feDropShadow dx="0" dy="1" stdDeviation="2" flood-color="#000000" flood-opacity="0.35"/></filter>
</defs>
<style>
text { fill: #ffffff; font-family: system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif; font-weight: 600; }
</style>
<g clip-path="url(#frame)">
${weatherSky(weather, slot)}
</g>
<text x="40" y="117" font-size="48" filter="url(#lift)">${greeting}</text>
</svg>
`;
  };

export { readmeHeader };
