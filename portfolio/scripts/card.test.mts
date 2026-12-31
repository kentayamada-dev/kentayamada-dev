import sharp from "sharp";
import { describe, expect, test } from "vitest";

import { joinPhrases, prepareCards } from "./card.mts";

interface Channel {
  readonly max: number;
}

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

describe("画像の描画", (): void => {
  test("記事の画像も、タイトルのない共通の画像も、1200×630 の PNG で描く", async (): Promise<void> => {
    const drawCard = await prepareCards(["記事のタイトル"]),
      found = await Promise.all(
        ["記事のタイトル", ""].map(async (title): Promise<string> => {
          const image = await drawCard({ locale: "ja", title }),
            { format, height, width } = await sharp(image).metadata();
          return `${format} ${String(width)}x${String(height)}`;
        }),
      );

    expect(found).toStrictEqual(["png 1200x630", "png 1200x630"]);
  });

  test("右下のアイコンを、黒いカードの上で見える白で描く", async (): Promise<void> => {
    const drawCard = await prepareCards([]),
      image = await drawCard({ locale: "ja", title: "" }),
      // 切り出しに続けて stats を呼ぶと、切り出す前の画像を集計するため、切り出した画像を読み直させる
      // https://github.com/lovell/sharp/blob/v0.35.6/docs/src/content/docs/api-input.md?plain=1#L111-L112
      logo = await sharp(image).extract({ height: 64, left: 1011, top: 470, width: 93 }).toBuffer(),
      { channels } = await sharp(logo).stats();

    expect(channels.map(({ max }: Channel): number => max)).toStrictEqual([255, 255, 255]);
  });

  test("入りきらない長さのタイトルでも、下のアバターと名前に重ならない", async (): Promise<void> => {
    const cardTitle = "とても長い記事のタイトル".repeat(20),
      drawCard = await prepareCards([cardTitle]),
      image = await drawCard({ locale: "ja", title: cardTitle }),
      // タイトルと、アバターと名前のあいだの余白
      margin = await sharp(image)
        .extract({ height: 60, left: 96, top: 390, width: 1008 })
        .toBuffer(),
      { channels } = await sharp(margin).stats();

    // 余白にカードの色（#1c1c1e）しかなければ、最も明るい値は、赤と緑が 28、青が 30 になる
    expect(channels.map(({ max }: Channel): number => max)).toStrictEqual([28, 28, 30]);
  });
});
