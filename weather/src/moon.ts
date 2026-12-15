// SVG に書く、月の座標と光の不透明度の、小数点以下の桁数
const digits = 2,
  fixed = (value: number): string => String(Number(value.toFixed(digits))),
  // 満月の位相。位相は、新月を 0、次の新月を 1 として数える
  fullMoon = 0.5,
  // 満月の夜の、月のまわりの光の中心の不透明度。光っている面が狭いほど弱める
  glowOpacity = 0.35,
  // 国立天文台の暦要項にある朔（新月）の時刻。2026 年の朔のうち、その年の朔弦望とのずれが最も小さくなるもの
  // https://eco.mtk.nao.ac.jp/koyomi/yoko/2026/rekiyou263.html
  knownNewMoon = Date.parse("2026-06-15T11:54:00+09:00"),
  // 新月から次の新月までの、平均の長さ（ミリ秒）。国立天文台の暦 Wiki にある平均の 29.53 日
  // https://eco.mtk.nao.ac.jp/koyomi/wiki/B7EEA4CECBFEA4C1B7E7A4B12FBCFEB4FCA4CECAD1C6B0.html
  lunation = 2_551_392_000,
  moonCenterX = 690,
  moonCenterY = 46,
  // 引数の at は UNIX 時間のミリ秒。その時刻の月の位相を、0 以上 1 未満で返す。
  // 平均の長さで数えるため、2026 年の朔弦望の時刻と比べると、最大で 16 時間ほどずれる
  moonPhase = (at: number): number => {
    const lunations = (at - knownNewMoon) / lunation;
    return lunations - Math.floor(lunations);
  },
  moonRadius = 16,
  // 光っている部分が、中心を通る横の線で、どこからどこまでかを x 座標で返す。
  // 満ちていく月は右の縁から、欠けていく月は左の縁から光り、明暗の境目は位相に合わせて縁から縁へ動く
  moonSpan = (phase: number): readonly [number, number] => {
    const terminator = moonRadius * Math.cos((Math.PI * phase) / fullMoon);
    if (phase < fullMoon) {
      return [moonCenterX + terminator, moonCenterX + moonRadius];
    }
    return [moonCenterX - moonRadius, moonCenterX - terminator];
  },
  // 光っている部分を、上の端から右の境目を通って下の端へ、左の境目を通って上の端へ戻る線で囲む。
  // 境目は、moonSpan の位置を通る半楕円。右の境目は中心より右、左の境目は中心より左を通るなら、時計回り（sweep-flag が 1）に描く
  moonlight = (phase: number): string => {
    const [left, right] = moonSpan(phase),
      center = fixed(moonCenterX),
      // 光っている面の割合は、中心を通る横の線で光っている幅の、直径に対する割合と同じになる
      glow = fixed((glowOpacity * (right - left)) / (moonRadius + moonRadius)),
      lower = fixed(moonCenterY + moonRadius),
      radius = fixed(moonRadius),
      upper = fixed(moonCenterY - moonRadius);
    return `<g class="moon">
<radialGradient id="moonglow"><stop offset="0" stop-color="#f4f1e0" stop-opacity="${glow}"/><stop offset="1" stop-color="#f4f1e0" stop-opacity="0"/></radialGradient>
<circle class="pulse" cx="${center}" cy="${fixed(moonCenterY)}" r="80" fill="url(#moonglow)"/>
<path d="M ${center} ${upper} A ${fixed(Math.abs(right - moonCenterX))} ${radius} 0 0 ${String(Number(right > moonCenterX))} ${center} ${lower} A ${fixed(Math.abs(left - moonCenterX))} ${radius} 0 0 ${String(Number(left < moonCenterX))} ${center} ${upper} Z" fill="#f6f1dc"/>
</g>`;
  };

export { moonPhase, moonlight };
