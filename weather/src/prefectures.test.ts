import { describe, expect, test } from "vitest";

import { prefectures } from "./prefectures.ts";

describe("天気と気温を読む都道府県", (): void => {
  test("47 都道府県を、ローマ字の名前で引ける", (): void => {
    const names = `hokkaido
aomori iwate miyagi akita yamagata fukushima
ibaraki tochigi gunma saitama chiba tokyo kanagawa
niigata toyama ishikawa fukui yamanashi nagano gifu shizuoka aichi
mie shiga kyoto osaka hyogo nara wakayama
tottori shimane okayama hiroshima yamaguchi
tokushima kagawa ehime kochi
fukuoka saga nagasaki kumamoto oita miyazaki kagoshima okinawa`.split(/\s+/v),
      unlisted = names.filter((name): boolean => !prefectures.has(name));

    expect([names.length, unlisted]).toStrictEqual([47, []]);
    expect(prefectures.size).toBe(47);
  });

  test("天気を読む地域は、電文を出す予報区のなかにある", (): void => {
    // 地域のコードの上 3 桁は、その地域を含む予報区のコードと同じになる
    const strays = [...prefectures]
      .filter(([, { area, office }]): boolean => area.slice(0, 3) !== office.slice(0, 3))
      .map(([name]): string => name);

    expect(strays).toStrictEqual([]);
  });
});
