import { Buffer } from "node:buffer";
import { promises } from "node:fs";

import { loadDefaultJapaneseParser } from "budoux";
import satori from "satori";
import sharp from "sharp";

import type { Locale } from "../src/locales.ts";
import { person } from "../src/person.ts";
import { bodyFontWeight, boldFontWeight, notoSansJpVariants } from "./font-variants.mts";

type FontWeight = typeof bodyFontWeight | typeof boldFontWeight;

type Style = Readonly<Record<string, number | string>>;

// Satori は、React の要素と同じ形のオブジェクトを、React なしで描ける
// https://github.com/vercel/satori/blob/0.67.1/README.md?plain=1#L83-L85
interface Box {
  readonly props: Readonly<Record<string, number | string | Style | readonly (Box | string)[]>>;
  readonly type: string;
}

interface Card {
  readonly locale: Locale;
  // 記事のタイトル。記事でないページで使う共通の画像では空にする
  readonly title: string;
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

interface Images {
  readonly avatar: string;
  readonly icon: string;
}

type DrawCard = (card: Card) => Promise<Buffer>;

const avatarSize = 72,
  box = (style: Style, ...children: readonly (Box | string)[]): Box => ({
    props: { children, style },
    type: "div",
  }),
  cardHeight = 630,
  cardWidth = 1200,
  clampedLines = 3,
  colors = { foreground: "#fff", muted: "#a1a1a1" },
  dataUrlPrefix = "data:image/png;base64,",
  // 英語の大きさにそろえると、文字数の少ない日本語の名前が職種より短くなる。日本語の大きさにそろえると、英語の名前が 1 行に入らない
  displayStyles: Readonly<Record<Locale, Style>> = {
    en: { fontSize: "120px", fontWeight: boldFontWeight, lineHeight: "136px" },
    ja: { fontSize: "168px", fontWeight: boldFontWeight, lineHeight: "184px" },
  },
  fontStyles = {
    caption: { color: colors.muted, marginTop: "16px" },
    headline: {
      display: "block",
      fontSize: "72px",
      fontWeight: boldFontWeight,
      lineClamp: clampedLines,
      lineHeight: "90px",
      overflowWrap: "anywhere",
      textWrap: "balance",
    },
    signature: { fontSize: "40px", fontWeight: boldFontWeight, lineHeight: "56px" },
  },
  fontWeights: readonly FontWeight[] = [bodyFontWeight, boldFontWeight],
  footerStyle = { alignItems: "center", display: "flex", gap: "16px" },
  iconHeight = 64,
  imageOf = (src: string, height: number, style: Style): Box => ({
    props: { height, src, style },
    type: "img",
  }),
  japaneseParser = loadDefaultJapaneseParser(),
  // 同じ大きさにそろえると、日本語の職種が英語より大きく見える
  jobTitleStyles: Readonly<Record<Locale, Style>> = {
    en: { fontSize: "56px", lineHeight: "76px" },
    ja: { fontSize: "48px", lineHeight: "64px" },
  },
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
  loadAvatar = async (): Promise<string> => {
    const image = await sharp("src/assets/avatar.png").resize(avatarSize).png().toBuffer();
    return `${dataUrlPrefix}${image.toString("base64")}`;
  },
  loadBackdrop = async (): Promise<string> => {
    const image = await sharp("src/assets/card-backdrop.svg").png().toBuffer();
    return `${dataUrlPrefix}${image.toString("base64")}`;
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
  loadIcon = async (): Promise<string> => {
    // アイコンは黒で描かれていて、黒いカードの上では見えないため、白に反転する
    const image = await sharp("src/assets/ky.svg")
      .resize({ height: iconHeight })
      .negate({ alpha: false })
      .png()
      .toBuffer();
    return `${dataUrlPrefix}${image.toString("base64")}`;
  },
  partsOf = (card: Card, { avatar, icon }: Images): Box[] => {
    const { locale, title } = card,
      { [locale]: displayStyle } = displayStyles,
      { [locale]: jobTitleStyle } = jobTitleStyles,
      {
        [locale]: { fullName, jobTitle },
      } = person,
      logo = imageOf(icon, iconHeight, { marginLeft: "auto" });
    if (title === "") {
      return [
        // 下の段を除いた範囲の、縦の中央に置く
        box(
          { marginBottom: "auto", marginTop: "auto" },
          box(displayStyle, fullName),
          box({ ...fontStyles.caption, ...jobTitleStyle }, jobTitle),
        ),
        box(footerStyle, logo),
      ];
    }
    return [
      box(fontStyles.headline, joinTitle(card)),
      box(
        footerStyle,
        imageOf(avatar, avatarSize, { borderRadius: "50%" }),
        box(fontStyles.signature, fullName),
        logo,
      ),
    ];
  },
  // OG 画像を PNG で描く関数を返す。titles には、描く記事のタイトルをすべて渡す。渡していない文字は、フォントを読み込まないため描けない
  prepareCards = async (titles: readonly string[]): Promise<DrawCard> => {
    const profiles = Object.values(person).flatMap(({ fullName, jobTitle }): string[] => [
        fullName,
        jobTitle,
      ]),
      [avatar, backdrop, fonts, icon] = await Promise.all([
        loadAvatar(),
        loadBackdrop(),
        loadFonts([...titles, ...profiles]),
        loadIcon(),
      ]);
    return async (card): Promise<Buffer> => {
      const svg = await satori(
        box(
          {
            backgroundImage: `url(${backdrop})`,
            boxSizing: "border-box",
            color: colors.foreground,
            display: "flex",
            flexDirection: "column",
            height: cardHeight,
            justifyContent: "space-between",
            padding: "96px",
            width: cardWidth,
          },
          ...partsOf(card, { avatar, icon }),
        ),
        { fonts, height: cardHeight, width: cardWidth },
      );
      return sharp(Buffer.from(svg)).removeAlpha().png().toBuffer();
    };
  };

export { joinPhrases, prepareCards };
