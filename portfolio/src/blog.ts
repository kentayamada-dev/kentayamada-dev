import { getRelativeLocaleUrl } from "astro:i18n";

import type { Locale } from "@/locales.ts";
import { person } from "@/person.ts";

export interface Summary {
  readonly description: string;
  readonly title: string;
}

// ブログの URL のうち、言語の名前のあとに続く部分。変えるときは、src/pages/ のなかにあるすべての blog/ ディレクトリの名前と、public/_headers のパスも合わせる
export const blogPath = "blog",
  blogTitle: Readonly<Record<Locale, string>> = { en: "Blog", ja: "ブログ" },
  // RSS フィードのパス。変えるときは、src/pages/[locale]/rss.xml.ts の名前も合わせる。
  // ファイルの名前を getRelativeLocaleUrl に渡すと、末尾にスラッシュが付いて開けない URL になるため、あとからつなぐ
  // https://github.com/withastro/astro/blob/astro%407.5.1/packages/astro/src/i18n/index.ts#L92-L93
  feedPath = (locale: Locale): string => `${getRelativeLocaleUrl(locale)}rss.xml`,
  // ブログの一覧のページと RSS フィードの、title と description
  indexSummary: Readonly<Record<Locale, Summary>> = {
    en: {
      description: "Blog of Kenta Yamada, a software engineer.",
      title: `${blogTitle.en} | ${person.en.fullName}`,
    },
    ja: {
      description: "ソフトウェアエンジニア山田健太のブログ。",
      title: `${blogTitle.ja} | ${person.ja.fullName}`,
    },
  },
  // 記事の Markdown のパス。変えるときは、src/pages/[locale]/blog/[slug].md.ts の名前と、public/_headers のパスも合わせる
  markdownPath = (locale: Locale, slug: string): string =>
    `${getRelativeLocaleUrl(locale, blogPath)}${slug}.md`;
