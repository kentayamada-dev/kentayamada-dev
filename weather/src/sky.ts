import type { Weather } from "./tokyo-forecast.ts";

type Slot = "afternoon" | "evening" | "morning" | "night";

// 文字を白で描くため、空はどの時間帯と天気でも、白い文字が読める濃さにする
interface Shade {
  readonly bottom: string;
  readonly cloud: string;
  readonly top: string;
}

interface Scene {
  readonly clouds: string;
  readonly lights: Readonly<Record<Slot, string>>;
  readonly precipitation: string;
  readonly shades: Readonly<Record<Slot, Shade>>;
}

const clearShades: Readonly<Record<Slot, Shade>> = {
    afternoon: { bottom: "#7fb6ec", cloud: "#ffffff", top: "#2f6fd0" },
    evening: { bottom: "#e07a5f", cloud: "#ffffff", top: "#2b2f6b" },
    morning: { bottom: "#f0b48c", cloud: "#ffffff", top: "#3f6fb5" },
    night: { bottom: "#1c2a55", cloud: "#ffffff", top: "#060b1f" },
  },
  // 同じ並びの雲を右に 800 ずらして 2 つ置き、左へ 800 流して繰り返すことで、切れ目なく流れ続けて見せる
  cloudLayers = `<g class="clouds" filter="url(#soft)">
<g class="drift far">
<g id="far-clouds">
<use href="#cloud" transform="translate(20 14) scale(0.5)"/>
<use href="#cloud" transform="translate(200 26) scale(0.45)"/>
<use href="#cloud" transform="translate(400 8) scale(0.55)"/>
<use href="#cloud" transform="translate(600 22) scale(0.5)"/>
<use href="#cloud" transform="translate(760 12) scale(0.45)"/>
</g>
<use href="#far-clouds" x="800"/>
</g>
<g class="drift near">
<g id="near-clouds">
<use href="#cloud" transform="translate(80 34)"/>
<use href="#cloud" transform="translate(300 18) scale(0.85)"/>
<use href="#cloud" transform="translate(520 40)"/>
<use href="#cloud" transform="translate(720 22) scale(0.9)"/>
</g>
<use href="#near-clouds" x="800"/>
</g>
</g>`,
  cloudyShades: Readonly<Record<Slot, Shade>> = {
    afternoon: { bottom: "#aab6c2", cloud: "#eef1f4", top: "#6d7d90" },
    evening: { bottom: "#7d6672", cloud: "#9a93a3", top: "#3a3c52" },
    morning: { bottom: "#b9b2ad", cloud: "#e6e9ee", top: "#6f7f95" },
    night: { bottom: "#2c3342", cloud: "#4a5263", top: "#151a24" },
  },
  // 予報を読めないときも、晴れと取り違えないよう、太陽や星を描かない
  dims: Readonly<Record<Slot, string>> = { afternoon: "", evening: "", morning: "", night: "" },
  // 満ち欠けは追わず、いつも同じ三日月にする。丸から、右上にずらした丸を切り抜いて欠けさせる
  moonlight = `<g class="moon">
<radialGradient id="moonglow"><stop offset="0" stop-color="#f4f1e0" stop-opacity="0.35"/><stop offset="1" stop-color="#f4f1e0" stop-opacity="0"/></radialGradient>
<mask id="crescent"><circle cx="690" cy="46" r="16" fill="#ffffff"/><circle cx="699" cy="39" r="14" fill="#000000"/></mask>
<circle class="pulse" cx="690" cy="46" r="80" fill="url(#moonglow)"/>
<circle cx="690" cy="46" r="16" fill="#f6f1dc" mask="url(#crescent)"/>
</g>`,
  // 動きを減らす設定で止める規則は、.rain use などより詳細度が低いため、!important で優先させる
  motions = `.drift { animation: drift 90s linear infinite; }
.drift.far { animation-duration: 160s; opacity: 0.5; }
.drift.near { opacity: 0.85; }
.rain { stroke: #ffffff; stroke-linecap: round; }
.rain.far { stroke-opacity: 0.35; stroke-width: 1; }
.rain.near { stroke-opacity: 0.6; stroke-width: 1.4; }
.rain use { animation: pour 0.7s linear infinite; }
.rain.far use { animation-duration: 1s; }
.snow { fill: #ffffff; }
.snow.far { opacity: 0.6; }
.snow.near { opacity: 0.9; }
.snow use { animation: snowfall 9s linear infinite; }
.snow.far use { animation-duration: 14s; }
.stars { fill: #ffffff; }
.pulse { animation: pulse 8s ease-in-out infinite alternate; transform-box: fill-box; transform-origin: center; }
.twinkle { animation: twinkle 3s ease-in-out infinite alternate; }
@keyframes drift { to { transform: translateX(-800px); } }
@keyframes pour { from { transform: translate(0, -30px); } to { transform: translate(-22px, 230px); } }
@keyframes snowfall { 0% { transform: translate(0, -10px); } 25% { transform: translate(10px, 45px); } 50% { transform: translate(-6px, 100px); } 75% { transform: translate(8px, 155px); } 100% { transform: translate(0, 210px); } }
@keyframes pulse { from { opacity: 0.7; transform: scale(0.92); } to { opacity: 1; transform: scale(1.06); } }
@keyframes twinkle { from { opacity: 0.25; } to { opacity: 0.95; } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }`,
  // 雨や雪は、遠くを細く薄くゆっくり、近くを太く濃く速く降らせ、奥行きを出す。
  // 読み込んだときから降っているよう、アニメーションの始まりを負の遅れでずらす
  rainFar = `<g class="rain far">
<use href="#streak" x="4" style="animation-delay: 0s"/>
<use href="#streak" x="45" style="animation-delay: -0.62s"/>
<use href="#streak" x="103" style="animation-delay: -0.24s"/>
<use href="#streak" x="134" style="animation-delay: -0.85s"/>
<use href="#streak" x="191" style="animation-delay: -0.47s"/>
<use href="#streak" x="233" style="animation-delay: -0.09s"/>
<use href="#streak" x="271" style="animation-delay: -0.71s"/>
<use href="#streak" x="327" style="animation-delay: -0.33s"/>
<use href="#streak" x="361" style="animation-delay: -0.94s"/>
<use href="#streak" x="416" style="animation-delay: -0.56s"/>
<use href="#streak" x="453" style="animation-delay: -0.18s"/>
<use href="#streak" x="499" style="animation-delay: -0.8s"/>
<use href="#streak" x="553" style="animation-delay: -0.42s"/>
<use href="#streak" x="608" style="animation-delay: -0.03s"/>
<use href="#streak" x="637" style="animation-delay: -0.65s"/>
<use href="#streak" x="685" style="animation-delay: -0.27s"/>
<use href="#streak" x="740" style="animation-delay: -0.89s"/>
<use href="#streak" x="793" style="animation-delay: -0.51s"/>
</g>`,
  rainNear = `<g class="rain near">
<use href="#streak" x="32" style="animation-delay: 0s"/>
<use href="#streak" x="86" style="animation-delay: -0.43s"/>
<use href="#streak" x="159" style="animation-delay: -0.17s"/>
<use href="#streak" x="195" style="animation-delay: -0.6s"/>
<use href="#streak" x="273" style="animation-delay: -0.33s"/>
<use href="#streak" x="318" style="animation-delay: -0.06s"/>
<use href="#streak" x="373" style="animation-delay: -0.5s"/>
<use href="#streak" x="431" style="animation-delay: -0.23s"/>
<use href="#streak" x="494" style="animation-delay: -0.66s"/>
<use href="#streak" x="565" style="animation-delay: -0.39s"/>
<use href="#streak" x="608" style="animation-delay: -0.13s"/>
<use href="#streak" x="676" style="animation-delay: -0.56s"/>
<use href="#streak" x="736" style="animation-delay: -0.29s"/>
<use href="#streak" x="788" style="animation-delay: -0.02s"/>
</g>`,
  rainyShades: Readonly<Record<Slot, Shade>> = {
    afternoon: { bottom: "#808a96", cloud: "#a3abb5", top: "#4a5563" },
    evening: { bottom: "#55505e", cloud: "#6e6a78", top: "#2a2d3c" },
    morning: { bottom: "#7f8791", cloud: "#9aa2ad", top: "#4d5766" },
    night: { bottom: "#232a36", cloud: "#394150", top: "#0f131b" },
  },
  // 描く形。雲はぼかして、輪郭をやわらかくする
  shapes = `<filter id="soft" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
<g id="cloud"><ellipse rx="64" ry="20"/><circle cx="-26" cy="-12" r="24"/><circle cx="8" cy="-22" r="30"/><circle cx="38" cy="-8" r="20"/></g>
<path id="streak" d="M0 0L-1.5 18"/>
<circle id="flake" r="2.6"/>
<circle id="flake-far" r="1.5"/>`,
  snowFar = `<g class="snow far">
<use href="#flake-far" x="11" style="animation-delay: 0s"/>
<use href="#flake-far" x="51" style="animation-delay: -8.65s"/>
<use href="#flake-far" x="102" style="animation-delay: -3.3s"/>
<use href="#flake-far" x="157" style="animation-delay: -11.96s"/>
<use href="#flake-far" x="219" style="animation-delay: -6.61s"/>
<use href="#flake-far" x="265" style="animation-delay: -1.26s"/>
<use href="#flake-far" x="313" style="animation-delay: -9.91s"/>
<use href="#flake-far" x="371" style="animation-delay: -4.56s"/>
<use href="#flake-far" x="419" style="animation-delay: -13.22s"/>
<use href="#flake-far" x="466" style="animation-delay: -7.87s"/>
<use href="#flake-far" x="530" style="animation-delay: -2.52s"/>
<use href="#flake-far" x="579" style="animation-delay: -11.17s"/>
<use href="#flake-far" x="619" style="animation-delay: -5.82s"/>
<use href="#flake-far" x="678" style="animation-delay: -0.48s"/>
<use href="#flake-far" x="728" style="animation-delay: -9.13s"/>
<use href="#flake-far" x="788" style="animation-delay: -3.78s"/>
</g>`,
  snowNear = `<g class="snow near">
<use href="#flake" x="41" style="animation-delay: 0s"/>
<use href="#flake" x="98" style="animation-delay: -5.56s"/>
<use href="#flake" x="183" style="animation-delay: -2.12s"/>
<use href="#flake" x="231" style="animation-delay: -7.69s"/>
<use href="#flake" x="306" style="animation-delay: -4.25s"/>
<use href="#flake" x="383" style="animation-delay: -0.81s"/>
<use href="#flake" x="437" style="animation-delay: -6.37s"/>
<use href="#flake" x="513" style="animation-delay: -2.93s"/>
<use href="#flake" x="571" style="animation-delay: -8.5s"/>
<use href="#flake" x="654" style="animation-delay: -5.06s"/>
<use href="#flake" x="725" style="animation-delay: -1.62s"/>
<use href="#flake" x="788" style="animation-delay: -7.18s"/>
</g>`,
  snowyShades: Readonly<Record<Slot, Shade>> = {
    afternoon: { bottom: "#c6ccd5", cloud: "#eef1f5", top: "#7f8ea3" },
    evening: { bottom: "#8a8597", cloud: "#a7a3b3", top: "#454a63" },
    morning: { bottom: "#c3c9d2", cloud: "#e8ebf0", top: "#7d8ba0" },
    night: { bottom: "#384054", cloud: "#566074", top: "#1b2130" },
  },
  starlight = `<g class="stars">
<circle cx="23" cy="65" r="1" class="twinkle" style="animation-delay: -1.8s"/>
<circle cx="50" cy="91" r="0.6"/>
<circle cx="90" cy="94" r="0.6"/>
<circle cx="105" cy="136" r="1.4" class="twinkle" style="animation-delay: -3s"/>
<circle cx="153" cy="60" r="1.2"/>
<circle cx="188" cy="71" r="1.2"/>
<circle cx="210" cy="119" r="1.2" class="twinkle" style="animation-delay: -0.2s"/>
<circle cx="251" cy="32" r="0.8"/>
<circle cx="277" cy="175" r="1.2"/>
<circle cx="304" cy="90" r="1.4" class="twinkle" style="animation-delay: -0.8s"/>
<circle cx="338" cy="86" r="1.4"/>
<circle cx="374" cy="84" r="1"/>
<circle cx="415" cy="77" r="0.8" class="twinkle" style="animation-delay: -0.5s"/>
<circle cx="438" cy="50" r="0.8"/>
<circle cx="467" cy="159" r="0.8"/>
<circle cx="505" cy="9" r="1.2" class="twinkle" style="animation-delay: -1.6s"/>
<circle cx="545" cy="66" r="0.8"/>
<circle cx="580" cy="102" r="1.4"/>
<circle cx="612" cy="143" r="1.2" class="twinkle" style="animation-delay: -2.7s"/>
<circle cx="648" cy="167" r="1.4"/>
<circle cx="673" cy="81" r="0.6"/>
<circle cx="708" cy="81" r="0.8" class="twinkle" style="animation-delay: -0.2s"/>
<circle cx="735" cy="38" r="1"/>
<circle cx="776" cy="27" r="1.4"/>
</g>`,
  // 晴れの日の光。時間帯ごとに太陽の高さと色を変え、夜は月と星にする。文字に重ならないよう、右に置く
  sunshine: Readonly<Record<Slot, string>> = {
    afternoon: `<g class="sun">
<radialGradient id="sunlight"><stop offset="0" stop-color="#fffbe6" stop-opacity="0.95"/><stop offset="0.18" stop-color="#fff1b8" stop-opacity="0.6"/><stop offset="1" stop-color="#fff1b8" stop-opacity="0"/></radialGradient>
<circle class="pulse" cx="690" cy="34" r="150" fill="url(#sunlight)"/>
<circle cx="690" cy="34" r="20" fill="#fffdf2"/>
</g>`,
    evening: `<g class="dusk">
<radialGradient id="afterglow"><stop offset="0" stop-color="#ffb37a" stop-opacity="0.7"/><stop offset="1" stop-color="#ff8a65" stop-opacity="0"/></radialGradient>
<circle class="pulse" cx="700" cy="215" r="230" fill="url(#afterglow)"/>
</g>`,
    morning: `<g class="sun">
<radialGradient id="sunrise"><stop offset="0" stop-color="#fff3df" stop-opacity="0.95"/><stop offset="0.2" stop-color="#ffd59a" stop-opacity="0.55"/><stop offset="1" stop-color="#ffc98a" stop-opacity="0"/></radialGradient>
<circle class="pulse" cx="690" cy="150" r="170" fill="url(#sunrise)"/>
<circle cx="690" cy="150" r="18" fill="#fff3df"/>
</g>`,
    night: `${moonlight}\n${starlight}`,
  },
  weatherScenes: Readonly<Record<Weather, Scene>> = {
    clear: {
      clouds: "",
      lights: sunshine,
      precipitation: "",
      shades: clearShades,
    },
    cloudy: {
      clouds: cloudLayers,
      lights: dims,
      precipitation: "",
      shades: cloudyShades,
    },
    rain: {
      clouds: cloudLayers,
      lights: dims,
      precipitation: `${rainFar}\n${rainNear}`,
      shades: rainyShades,
    },
    sleet: {
      clouds: cloudLayers,
      lights: dims,
      precipitation: `${rainFar}\n${snowNear}`,
      shades: rainyShades,
    },
    snow: {
      clouds: cloudLayers,
      lights: dims,
      precipitation: `${snowFar}\n${snowNear}`,
      shades: snowyShades,
    },
    unknown: { clouds: "", lights: dims, precipitation: "", shades: clearShades },
  },
  weatherSky = (weather: Weather, slot: Slot): string => {
    const {
        [weather]: { clouds, lights, precipitation, shades },
      } = weatherScenes,
      { [slot]: light } = lights,
      {
        [slot]: { bottom, cloud, top: zenith },
      } = shades;
    return `<defs>
<linearGradient id="sky" x2="0" y2="1"><stop offset="0" stop-color="${zenith}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>
${shapes}
</defs>
<style>
.clouds { fill: ${cloud}; }
${motions}
</style>
<rect width="800" height="200" fill="url(#sky)"/>
${light}
${clouds}
${precipitation}`;
  };

export type { Slot };

export { weatherSky };
