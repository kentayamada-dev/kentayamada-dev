import unicodeRanges from "@fontsource/noto-sans-jp/unicode.json" with { type: "json" };

interface FontVariant {
  display: "swap";
  src: [string];
  style: "normal";
  unicodeRange: [string, ...string[]];
  weight: number;
}

// 配信する Noto Sans JP の太さ。本文は 400、font-semibold は 600。ほかの太さのクラスを使うときは、ここに足し、astro.config.ts の variants にも並べる
const bodyFontWeight = 400,
  boldFontWeight = 600,
  hexadecimal = 16,
  // 範囲（"U+4e9c,U+5f27-5f29" のように、1 文字か両端をカンマで並べたもの）に、文字のどれかが入るかを返す
  includesAny = (unicodeRange: string, codePoints: readonly number[]): boolean =>
    unicodeRange.split(",").some((part): boolean => {
      const [from = "", to = from] = part.replace("U+", "").split("-"),
        first = Number.parseInt(from, hexadecimal),
        last = Number.parseInt(to, hexadecimal);
      return codePoints.some((codePoint): boolean => first <= codePoint && codePoint <= last);
    }),
  // パッケージの unicode.json の範囲ごとに分けたファイルを、太さの分だけ並べる。ブラウザは、ページの文字に要る範囲のファイルだけを取る。
  // 並べた範囲の @font-face は、使わないものもすべてのページの HTML に入るため、texts の文字が入る範囲だけに絞る
  notoSansJpVariants = (
    weights: readonly number[],
    texts: readonly string[],
  ): [FontVariant, ...FontVariant[]] => {
    const beginning = 0,
      characters = [...new Set(texts.join(""))],
      codePoints = characters.map((character): number => Number(character.codePointAt(beginning))),
      subsets = Object.entries(unicodeRanges).filter(
        ([, range]: readonly [string, string]): boolean => includesAny(range, codePoints),
      ),
      [first, ...rest] = weights.flatMap((weight): FontVariant[] =>
        subsets.map(([subset, range]: readonly [string, string]): FontVariant => {
          const [firstRange = "", ...otherRanges] = range.split(",");
          return {
            display: "swap",
            // ファイルの名前では、unicode.json の [0] のような名前から角かっこを除いた数字になる
            src: [
              `@fontsource/noto-sans-jp/files/noto-sans-jp-${subset.replace("[", "").replace("]", "")}-${String(weight)}-normal.woff2`,
            ],
            style: "normal",
            unicodeRange: [firstRange, ...otherRanges],
            weight,
          };
        }),
      );
    // Astro の local のプロバイダーは、variants に 1 つ以上を求める
    if (typeof first !== "object") {
      throw new TypeError("@fontsource/noto-sans-jp の範囲に入る文字がありません");
    }
    return [first, ...rest];
  };

export { bodyFontWeight, boldFontWeight, notoSansJpVariants };
