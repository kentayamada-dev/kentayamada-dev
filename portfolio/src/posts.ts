import type { GetStaticPathsItem, GetStaticPathsResult } from "astro";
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

interface Located {
  readonly locale: string;
  readonly slug: string;
}

export interface Post {
  readonly entry: CollectionEntry<"blog">;
  readonly locale: Locale;
  readonly slug: string;
  // 先頭の項目も含めた、記事のファイルの中身
  readonly source: string;
}

// すべての言語の記事を、新しい順に返す。記事の id は、src/content/blog/ から見た <記事の名前>/<言語> になる。
// 言語を切り替えても同じ記事を読めるよう、どの記事にもすべての言語を求め、欠けていればビルドを止める
export const getPosts = async (): Promise<Post[]> => {
    const entries = await getCollection("blog"),
      // ページは workerd のなかで作られ、ファイルを読めないため、記事のファイルの中身をビルドのときに取り込む。
      // 記事を置く場所（src/content.config.ts の base）を変えるときは、ここも合わせる
      files = import.meta.glob<string>("/src/content/blog/**/*.md", {
        eager: true,
        import: "default",
        query: "?raw",
      }),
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
              match = entries.find((entry: Identified): boolean => entry.id === id),
              path = `src/content/blog/${id}.md`,
              source = files[`/${path}`];
            if (typeof match !== "object" || typeof source !== "string") {
              throw new TypeError(`ブログの記事 ${path} がありません`);
            }
            return { entry: match, locale, slug, source };
          }),
        )
        .toSorted(
          (left: Dated, right: Dated): number =>
            right.entry.data.date.getTime() - left.entry.data.date.getTime(),
        )
    );
  },
  postPaths = async (): Promise<GetStaticPathsResult> => {
    const posts = await getPosts();
    return posts.map((post: Located): GetStaticPathsItem => ({
      params: { locale: post.locale, slug: post.slug },
      props: { post },
    }));
  };
