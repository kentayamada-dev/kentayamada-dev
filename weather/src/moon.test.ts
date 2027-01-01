import { describe, expect, test } from "vitest";

import { moonPhase, moonlight } from "./moon.ts";

// SVG の月で、光っている部分を囲むパス
const litPath = /<path d="(?<path>[^"]+)" fill="#f6f1dc"\/>/gv,
  // 位相が phase の月を描いた SVG から、光っている部分のパスを返す
  pathsAt = (phase: number): string[] =>
    [...moonlight(phase).matchAll(litPath)].map(({ groups: { path = "" } = {} }): string => path),
  // 位相を 4 つに分け、新月から上弦までを 0、上弦から満月までを 1、満月から下弦までを 2、下弦から次の新月までを 3 で返す
  quarterAt = (at: number): number => Math.floor(moonPhase(at) * 4);

describe("時刻から求める月の位相", (): void => {
  test("国立天文台の暦要項にある朔弦望の、1 時間前と 1 時間後のあいだに、新月・上弦・満月・下弦を迎える", (): void => {
    // https://eco.mtk.nao.ac.jp/koyomi/yoko/2026/rekiyou263.html の朔・上弦・望・下弦の時刻
    const quarters = [
      "2026-01-19T04:52:00+09:00",
      "2026-01-26T13:47:00+09:00",
      "2026-02-02T07:09:00+09:00",
      "2026-02-09T21:43:00+09:00",
      "2026-12-17T14:43:00+09:00",
      "2026-12-24T10:28:00+09:00",
    ].map((time): readonly [number, number] => {
      const at = Date.parse(time);
      return [quarterAt(at - 3_600_000), quarterAt(at + 3_600_000)];
    });

    expect(quarters).toStrictEqual([
      [3, 0],
      [0, 1],
      [1, 2],
      [2, 3],
      [0, 1],
      [1, 2],
    ]);
  });
});

describe("位相ごとに描く月の形", (): void => {
  test("満ちていく月は右側、欠けていく月は左側が光り、位相に合わせて境目が動く", (): void => {
    const paths = [
      pathsAt(0),
      pathsAt(0.125),
      pathsAt(0.25),
      pathsAt(0.375),
      pathsAt(0.5),
      pathsAt(0.625),
      pathsAt(0.75),
      pathsAt(0.875),
    ];

    // パスは、上の端から右の境目を通って下の端へ、左の境目を通って上の端へ戻る。
    // 円弧の sweep-flag が 1 なら時計回りで、上から下へなら中心より右、下から上へなら中心より左を通る
    expect(paths).toStrictEqual([
      // 新月: 右の縁と、右を通る境目が重なり、光る部分がない
      ["M 690 30 A 16 16 0 0 1 690 62 A 16 16 0 0 0 690 30 Z"],
      // 新月と上弦のあいだ: 右の縁と、右を通る境目のあいだが光る
      ["M 690 30 A 16 16 0 0 1 690 62 A 11.31 16 0 0 0 690 30 Z"],
      // 上弦: 右の縁と、中心を通る縦の線のあいだが光る
      ["M 690 30 A 16 16 0 0 1 690 62 A 0 16 0 0 0 690 30 Z"],
      // 上弦と満月のあいだ: 右の縁と、左を通る境目のあいだが光る
      ["M 690 30 A 16 16 0 0 1 690 62 A 11.31 16 0 0 1 690 30 Z"],
      // 満月: 右の縁と左の縁のあいだが光る
      ["M 690 30 A 16 16 0 0 1 690 62 A 16 16 0 0 1 690 30 Z"],
      // 満月と下弦のあいだ: 右を通る境目と、左の縁のあいだが光る
      ["M 690 30 A 11.31 16 0 0 1 690 62 A 16 16 0 0 1 690 30 Z"],
      // 下弦: 中心を通る縦の線と、左の縁のあいだが光る
      ["M 690 30 A 0 16 0 0 0 690 62 A 16 16 0 0 1 690 30 Z"],
      // 下弦と新月のあいだ: 左を通る境目と、左の縁のあいだが光る
      ["M 690 30 A 11.31 16 0 0 0 690 62 A 16 16 0 0 1 690 30 Z"],
    ]);
  });
});
