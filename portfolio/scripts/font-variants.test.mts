import { describe, expect, test } from "vitest";

import { notoSansJpVariants } from "./font-variants.mts";

describe("並べる範囲", (): void => {
  test("文字が入る範囲のファイルだけを、太さの分だけ並べる", (): void => {
    expect(notoSansJpVariants([400, 600], ["亜"])).toMatchObject([
      { src: ["@fontsource/noto-sans-jp/files/noto-sans-jp-93-400-normal.woff2"], weight: 400 },
      { src: ["@fontsource/noto-sans-jp/files/noto-sans-jp-93-600-normal.woff2"], weight: 600 },
    ]);
  });

  test("どの文章の文字も調べ、BMP の外の文字も 1 文字として扱う", (): void => {
    expect(notoSansJpVariants([400], ["亜亜", "𠮟"])).toMatchObject([
      { src: ["@fontsource/noto-sans-jp/files/noto-sans-jp-1-400-normal.woff2"] },
      { src: ["@fontsource/noto-sans-jp/files/noto-sans-jp-93-400-normal.woff2"] },
    ]);
  });

  // ÿ（U+FF）は latin の U+0000-00FF の終わり、Ā（U+100）は latin-ext の U+0100-02BA の始まり。どちらも、59 番の U+fe-102 にも入る
  test("範囲の両端の文字も、その範囲に入れる", (): void => {
    expect(notoSansJpVariants([400], ["ÿ"])).toMatchObject([
      { src: ["@fontsource/noto-sans-jp/files/noto-sans-jp-59-400-normal.woff2"] },
      { src: ["@fontsource/noto-sans-jp/files/noto-sans-jp-latin-400-normal.woff2"] },
    ]);
    expect(notoSansJpVariants([400], ["Ā"])).toMatchObject([
      { src: ["@fontsource/noto-sans-jp/files/noto-sans-jp-59-400-normal.woff2"] },
      { src: ["@fontsource/noto-sans-jp/files/noto-sans-jp-latin-ext-400-normal.woff2"] },
    ]);
  });
});

describe("並べる範囲がないとき", (): void => {
  test("文章がないか空なら、失敗する", (): void => {
    expect((): unknown => notoSansJpVariants([400], [])).toThrow(
      "@fontsource/noto-sans-jp の範囲に入る文字がありません",
    );
    expect((): unknown => notoSansJpVariants([400], [""])).toThrow(
      "@fontsource/noto-sans-jp の範囲に入る文字がありません",
    );
  });

  test("Noto Sans JP にない文字だけなら、失敗する", (): void => {
    expect((): unknown => notoSansJpVariants([400], ["😀"])).toThrow(
      "@fontsource/noto-sans-jp の範囲に入る文字がありません",
    );
  });
});
