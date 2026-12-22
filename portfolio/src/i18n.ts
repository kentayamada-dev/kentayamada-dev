import type { Locale } from "@/locales.ts";
import { defaultLocale, locales } from "@/locales.ts";

interface Preference {
  readonly language: string;
  readonly quality: number;
}

// 同じドメインのほかのホストや https でないページから、同じ名前の Cookie で選んだ言語を書き換えられないよう、__Host- の接頭辞を付ける
// https://github.com/httpwg/http-extensions/blob/1623fd3a2b34624d1255c30033b502040e0efdb4/draft-ietf-httpbis-rfc6265bis.md?plain=1#L861-L873
const localeCookie = "__Host-locale",
  // pickLocale で選んだ言語によって変わる応答に付ける Vary の値。Cookie とブラウザの言語の値ごとに、キャッシュに分けて残させる
  localeVary = "Accept-Language, Cookie",
  // Accept-Language の優先度の高い順に、地域を除いた言語（en-US なら en）で locales に合うものを選び、どれも合わなければ既定の言語にする。
  // Astro.preferredLocale は地域つきのタグを言語だけのタグに合わせないため、自分で選ぶ
  // https://www.rfc-editor.org/rfc/rfc9110#section-12.5.4 https://github.com/withastro/astro/blob/astro%407.4.13/packages/astro/src/i18n/utils.ts#L65-L69
  matchLocale = (acceptLanguage: string): Locale => {
    const none = 0,
      [matched = defaultLocale] = acceptLanguage
        .split(",")
        .map((entry): Preference => {
          const [range = "", ...parameters] = entry.split(";").map((part): string => part.trim()),
            [language = ""] = range.toLowerCase().split("-"),
            // 優先度（q）を省いた言語は、最も高い 1 とみなす
            quality = parameters.find((parameter): boolean => parameter.startsWith("q=")) ?? "q=1";
          return { language, quality: Number(quality.slice("q=".length)) };
        })
        .filter(({ quality }): boolean => quality > none)
        .toSorted((left, right): number => right.quality - left.quality)
        .flatMap(({ language }): Locale[] =>
          locales.filter((locale): boolean => locale === language),
        );
    return matched;
  },
  // 候補を前から見て、locales に最初に合ったものを選ぶ。どれも合わなければ、ブラウザの言語（Accept-Language）で選ぶ
  pickLocale = (candidates: readonly string[], acceptLanguage: string): Locale => {
    const [picked = matchLocale(acceptLanguage)] = candidates.flatMap((candidate): Locale[] =>
      locales.filter((locale): boolean => locale === candidate),
    );
    return picked;
  };

export { localeCookie, localeVary, pickLocale };
