import { expect, test } from "@playwright/test";

import { pages } from "./built-pages.ts";

interface PageCharacters {
  readonly characters: readonly string[];
  readonly path: string;
}

// ページの文字のうち、配信するどのフォントの範囲にも入らないものを返す。
// ページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
const readUncovered = (): string[] => {
  const beginning = 0,
    {
      document: { body, fonts },
    } = globalThis,
    characters = [...new Set(body.textContent)],
    hexadecimal = 16,
    // unicodeRange は、"U+0-FF, U+131" のように、1 文字か両端の 16 進数をカンマで並べた文字列
    ranges = [...fonts].flatMap(({ unicodeRange }): string[] => unicodeRange.split(","));
  return characters.filter((character): boolean => {
    const codePoint = Number(character.codePointAt(beginning));
    return !ranges.some((range): boolean => {
      const [from = "", to = from] = range.replaceAll("U+", "").split("-");
      return (
        Number.parseInt(from, hexadecimal) <= codePoint &&
        codePoint <= Number.parseInt(to, hexadecimal)
      );
    });
  });
};

// 配信する範囲は scripts/site-texts.mts が集めた文字で決まるため、そこにない文字（GitHub から取るリポジトリの説明など）は、範囲から漏れると OS のフォントで描かれる。
// 絵文字のように Noto Sans JP にない文字をページで使うときは、ここで除く
test.describe("フォントの範囲", { tag: "@pages" }, (): void => {
  test("どのページの文字も、配信するフォントで描ける", async ({ context }): Promise<void> => {
    const found = await Promise.all(
        pages.map(async ({ path }): Promise<PageCharacters> => {
          const tab = await context.newPage();
          await tab.goto(path);
          return { characters: await tab.evaluate(readUncovered), path };
        }),
      ),
      uncovered = found.flatMap(({ characters, path }): string[] =>
        characters.map((character): string => `${path}: ${character}`),
      );

    expect.soft(uncovered).toStrictEqual([]);
  });
});
