import type { CollectionEntry } from "astro:content";
import { getCollection } from "astro:content";

import type { Locale } from "@/locales.ts";
import { locales } from "@/locales.ts";

interface Identified {
  readonly id: string;
}

interface Dated {
  readonly entry: { readonly data: { readonly date: Readonly<Date> } };
}

export interface Post {
  readonly entry: CollectionEntry<"blog">;
  readonly locale: Locale;
  readonly slug: string;
}

// すべての言語の記事を、新しい順に返す。記事の id は、src/content/blog/ から見た <記事の名前>/<言語> になる。
// 言語を切り替えても同じ記事を読めるよう、どの記事にもすべての言語を求め、欠けていればビルドを止める
export const getPosts = async (): Promise<Post[]> => {
  const entries = await getCollection("blog"),
    slugs = new Set(
      entries.map((entry: Identified): string => {
        const [slug = ""] = entry.id.split("/");
        return slug;
      }),
    );
  return (
    [...slugs]
      // 記事の順は getCollection では決まらないため、同じ日の記事の順がビルドごとに変わらないよう、先に名前の順に並べる
      // https://github.com/withastro/docs/blob/1a65f7cea67e060bd4a60b3c00cc6a7f0732b417/src/content/docs/en/guides/content-collections.mdx?plain=1#L449
      .toSorted((left, right): number => left.localeCompare(right))
      .flatMap((slug): Post[] =>
        locales.map((locale): Post => {
          const id = `${slug}/${locale}`,
            match = entries.find((entry: Identified): boolean => entry.id === id);
          if (typeof match !== "object") {
            throw new TypeError(`ブログの記事 src/content/blog/${id}.md がありません`);
          }
          return { entry: match, locale, slug };
        }),
      )
      .toSorted(
        (left: Dated, right: Dated): number =>
          right.entry.data.date.getTime() - left.entry.data.date.getTime(),
      )
  );
};
