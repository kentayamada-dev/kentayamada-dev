import { Buffer } from "node:buffer";
import { promises } from "node:fs";

import { loadDefaultJapaneseParser } from "budoux";
import satori from "satori";
import sharp from "sharp";

import type { Locale } from "../src/locales.ts";
import { person } from "../src/person.ts";
import { bodyFontWeight, boldFontWeight, notoSansJpVariants } from "./font-variants.mts";

type Child = Box | string;

type FontWeight = typeof bodyFontWeight | typeof boldFontWeight;

type Style = Readonly<Record<string, number | string>>;

// Satori は、React の要素と同じ形のオブジェクトを、React なしで描ける
// https://github.com/vercel/satori/blob/0.67.1/README.md?plain=1#L83-L85
interface Box {
  readonly props: Readonly<Record<string, number | string | Style | readonly Child[]>>;
  readonly type: string;
}

interface Card {
  readonly locale: Locale;
  // 記事のタイトル。記事でないページで使う共通の画像では空にする
  readonly title: string;
}

interface CardParts extends Card {
  readonly avatar: string;
  readonly hostname: string;
}

interface Font {
  readonly data: Buffer;
  readonly name: string;
  readonly style: "normal";
  readonly weight: FontWeight;
}

interface FontFile {
  readonly src: readonly [string];
  readonly unicodeRange: readonly string[];
}

type DrawCard = (card: Card) => Promise<Buffer>;

const avatarSize = 64,
  box = (style: Style, ...children: readonly Child[]): Box => ({
    props: { children, style },
    type: "div",
  }),
  cardHeight = 315,
  cardWidth = 600,
  // サイトのライトの配色。Satori は Tailwind の @theme を読めないため、値は src/styles/global.css に合わせる
  colors = { foreground: "#1f2328", line: "#d1d9e0", muted: "#4d565f", page: "#fff" },
  createAvatar = (src: string): Box => ({
    props: {
      height: avatarSize,
      src,
      style: { border: `1px solid ${colors.line}`, borderRadius: "50%", boxSizing: "border-box" },
      width: avatarSize,
    },
    type: "img",
  }),
  // SVG の 1px を、画像の 1px にする密度
  // https://github.com/lovell/sharp/blob/v0.35.6/docs/src/content/docs/api-constructor.md?plain=1#L44
  density = 72,
  // サイトの文字の大きさのまま大きく写すため、1200×630 の画像を、半分の大きさで組んで 2 倍に描く
  deviceScale = 2,
  // サイトの文字の大きさのうち、画面が md より狭いときの値。src/styles/global.css に合わせる
  fontStyles = {
    body: { color: colors.muted, fontSize: "16px", lineHeight: "24px" },
    display: { fontSize: "60px", fontWeight: boldFontWeight, lineHeight: "60px" },
    heading: { fontSize: "18px", fontWeight: boldFontWeight, lineHeight: "28px" },
    headline: { fontSize: "30px", fontWeight: boldFontWeight, lineHeight: "40px" },
    title: { color: colors.muted, fontSize: "24px", lineHeight: "32px" },
  },
  fontWeights: readonly FontWeight[] = [bodyFontWeight, boldFontWeight],
  headerOf = ({ avatar, hostname }: CardParts, ...children: readonly Box[]): Box =>
    box(
      { alignItems: "center", display: "flex", gap: "16px" },
      createAvatar(avatar),
      ...children,
      box({ ...fontStyles.heading, marginLeft: "auto" }, hostname),
    ),
  japaneseParser = loadDefaultJapaneseParser(),
  // 文節の途中で折り返させないよう、文節のなかの日本語の文字の前後に、改行を禁じる幅のない文字（U+2060）を挟む。英単語のあいだの空白では折り返せる。
  // Satori の word-break は、auto-phrase が normal と同じで、keep-all でも「ビル」と「ド」のように語の途中で折り返すため
  // https://github.com/vercel/satori/blob/0.67.1/README.md?plain=1#L342
  joinPhrases = (text: string): string =>
    japaneseParser
      .parse(text)
      .map((phrase): string =>
        phrase.replaceAll(/(?<=\P{ASCII}\s*)(?=.)|(?<=\S\s*)(?=\P{ASCII})/gv, "\u2060"),
      )
      .join(""),
  joinTitle = ({ locale, title }: Card): string => {
    if (locale === "ja") {
      return joinPhrases(title);
    }
    return title;
  },
  lineLimit = 4,
  loadAvatar = async (): Promise<string> => {
    const image = await sharp("src/assets/avatar.png")
      .resize(avatarSize * deviceScale)
      .png()
      .toBuffer();
    return `data:image/png;base64,${image.toString("base64")}`;
  },
  loadFonts = async (texts: readonly string[]): Promise<Font[]> => {
    const fonts = await Promise.all(
      fontWeights.flatMap((weight): Promise<Font>[] =>
        notoSansJpVariants([weight], texts).map(
          async ({ src: [file], unicodeRange }: FontFile): Promise<Font> => ({
            // 読むのは、@fontsource/noto-sans-jp のファイルだけのため
            // oxlint-disable-next-line security/detect-non-literal-fs-filename
            data: await promises.readFile(`node_modules/${file}`),
            // Satori は、同じ名前のフォントから 1 つだけを選ぶ。文字の範囲ごとに別の名前を付けて、その文字を持つフォントを探させる
            // https://github.com/vercel/satori/blob/0.67.1/src/font.ts#L589-L624
            name: unicodeRange.join(","),
            style: "normal",
            weight,
          }),
        ),
      ),
    );
    return fonts;
  },
  partsOf = (parts: CardParts): Box[] => {
    const { locale, title } = parts,
      {
        [locale]: { fullName, jobTitle },
      } = person;
    if (title === "") {
      return [
        headerOf(parts),
        box(
          { display: "flex", flexDirection: "column", gap: "16px" },
          box(fontStyles.display, fullName),
          box(fontStyles.title, jobTitle),
        ),
      ];
    }
    return [
      headerOf(parts, box({}, box(fontStyles.heading, fullName), box(fontStyles.body, jobTitle))),
      box(
        {
          ...fontStyles.headline,
          display: "block",
          lineClamp: lineLimit,
          overflowWrap: "anywhere",
          textWrap: "balance",
        },
        joinTitle(parts),
      ),
    ];
  },
  // OG 画像を PNG で描く関数を返す。titles には、描く記事のタイトルをすべて渡す。渡していない文字は、フォントを読み込まないため描けない
  prepareCards = async (hostname: string, titles: readonly string[]): Promise<DrawCard> => {
    const profiles = Object.values(person).flatMap(({ fullName, jobTitle }): string[] => [
        fullName,
        jobTitle,
      ]),
      [avatar, fonts] = await Promise.all([
        loadAvatar(),
        loadFonts([hostname, ...titles, ...profiles]),
      ]);
    return async (card): Promise<Buffer> => {
      const svg = await satori(
        box(
          {
            backgroundColor: colors.page,
            boxSizing: "border-box",
            color: colors.foreground,
            display: "flex",
            flexDirection: "column",
            height: cardHeight,
            justifyContent: "space-between",
            padding: "40px",
            width: cardWidth,
          },
          ...partsOf({ ...card, avatar, hostname }),
        ),
        { fonts, height: cardHeight, pointScaleFactor: deviceScale, width: cardWidth },
      );
      return sharp(Buffer.from(svg), { density: density * deviceScale })
        .removeAlpha()
        .png()
        .toBuffer();
    };
  };

export { joinPhrases, prepareCards };
