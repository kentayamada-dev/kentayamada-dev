import { promises } from "node:fs";

import type { Loader } from "astro/loaders";
import { object, string } from "astro/zod";

import type { Locale } from "../src/locales.ts";
import { locales } from "../src/locales.ts";
import { prepareCards } from "./card.mts";

interface CardFile {
  readonly directory: string;
  readonly locale: Locale;
  readonly title: string;
}

// 記事の id は <記事の名前>/<言語>
interface Post {
  readonly id: string;
  readonly title: string;
}

// 変えるときは、src/open-graph.ts も合わせる
const cardDirectory = ".astro/og",
  cardFilesOf = (posts: readonly Post[]): CardFile[] => [
    ...locales.map((locale): CardFile => ({ directory: cardDirectory, locale, title: "" })),
    ...locales.flatMap((locale): CardFile[] =>
      posts
        .filter(({ id }): boolean => id.endsWith(`/${locale}`))
        .map(({ id, title }): CardFile => {
          const [slug = ""] = id.split("/");
          return { directory: `${cardDirectory}/${slug}`, locale, title };
        }),
    ),
  ],
  postSchema = object({ title: string() }),
  // 記事を読み込むローダーに、言語ごとの共通の OG 画像と、記事ごとの OG 画像を描く処理を足す。
  // ページは workerd のなかで作られ、ファイルに書けないため、Node.js で動くローダーで描く
  // https://github.com/withastro/docs/blob/565bb9f56404e331deebb6d66594ebb43902cadc/src/content/docs/en/guides/integrations-guide/cloudflare.mdx?plain=1#L227-L240
  withCards = ({ load, name }: Readonly<Pick<Loader, "load" | "name">>): Loader => ({
    async load(context): Promise<void> {
      await load(context);
      const blogPosts = context.store.entries().map(([id, { data }]): Post => {
          const { title } = postSchema.parse(data);
          return { id, title };
        }),
        { hostname } = new URL("/", context.config.site),
        drawCard = await prepareCards(
          hostname,
          blogPosts.map(({ title }): string => title),
        );
      // 消した記事や名前を変えた記事の画像を、サイトに残さないため
      await promises.rm(cardDirectory, { force: true, recursive: true });
      await Promise.all(
        cardFilesOf(blogPosts).map(async ({ directory, locale, title }): Promise<void> => {
          const image = await drawCard({ locale, title });
          // 書くのは、cardDirectory のなかだけのため
          // oxlint-disable-next-line security/detect-non-literal-fs-filename
          await promises.mkdir(directory, { recursive: true });
          // oxlint-disable-next-line security/detect-non-literal-fs-filename
          await promises.writeFile(`${directory}/${locale}.png`, image);
        }),
      );
    },
    name,
  });

export { withCards };
