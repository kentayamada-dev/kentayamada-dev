import sharp from "sharp";
import { describe, expect, test } from "vitest";

import { joinPhrases, prepareCards } from "./card.mts";

describe("タイトルの折り返し", (): void => {
  // \u2060 は、前後での改行を禁じる幅のない文字。文節の境目と、英単語のあいだの空白には入らない
  test("文節の境目と、英単語のあいだの空白でだけ折り返せる", (): void => {
    expect(joinPhrases("VS Code の拡張機能を作って公開するまで")).toBe(
      [
        "VS Code \u2060の",
        "拡\u2060張\u2060機\u2060能\u2060を",
        "作\u2060っ\u2060て",
        "公\u2060開\u2060す\u2060る\u2060ま\u2060で",
      ].join(""),
    );
  });

  test("空の文字は、空のまま返す", (): void => {
    expect(joinPhrases("")).toBe("");
  });
});

describe("OG 画像", (): void => {
  test("記事の画像も、タイトルのない共通の画像も、1200×630 の PNG で描く", async (): Promise<void> => {
    const drawCard = await prepareCards("example.com", ["記事のタイトル"]),
      images = await Promise.all([
        drawCard({ locale: "ja", title: "記事のタイトル" }),
        drawCard({ locale: "ja", title: "" }),
        drawCard({ locale: "en", title: "" }),
      ]),
      found = await Promise.all(
        images.map(async (image): Promise<string> => {
          const { format, height, width } = await sharp(image).metadata();
          return `${format} ${String(width)}x${String(height)}`;
        }),
      );

    expect(found).toStrictEqual(["png 1200x630", "png 1200x630", "png 1200x630"]);
  });

  test("入りきらない長さのタイトルでも、下の余白にはみ出さない", async (): Promise<void> => {
    const title = "とても長い記事のタイトル".repeat(20),
      drawCard = await prepareCards("example.com", [title]),
      image = await drawCard({ locale: "ja", title }),
      margin = await sharp(image)
        .extract({ height: 80, left: 0, top: 550, width: 1200 })
        .toBuffer(),
      { channels } = await sharp(margin).stats();

    // 余白がすべて白なら、赤・緑・青のどれも、最も暗い値が 255 になる
    expect(channels.map(({ min }): number => min)).toStrictEqual([255, 255, 255]);
  });
});
