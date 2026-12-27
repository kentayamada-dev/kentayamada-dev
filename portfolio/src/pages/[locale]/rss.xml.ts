import type { RSSFeedItem } from "@astrojs/rss";
import rss from "@astrojs/rss";
import type { APIRoute, GetStaticPathsItem, GetStaticPathsResult } from "astro";
import { getAbsoluteLocaleUrl } from "astro:i18n";

import type { Summary } from "@/blog.ts";
import { blogPath, indexSummary } from "@/blog.ts";
import { getPosts } from "@/posts.ts";

interface Props extends Summary {
  readonly locale: string;
}

interface FeedContext {
  readonly props: Props;
}

interface FeedPost {
  readonly entry: {
    readonly data: {
      readonly date: Readonly<Date>;
      readonly description: string;
      readonly title: string;
    };
  };
  readonly locale: string;
  readonly slug: string;
}

export const GET: APIRoute<Props> = async (context: FeedContext): Promise<Response> => {
    const feed = context.props,
      posts = await getPosts();
    return rss({
      customData: `<language>ja</language>`,
      description: feed.description,
      items: (feed.locale === "ja"
        ? posts.filter((post: FeedPost): boolean => post.locale === "ja").toReversed()
        : posts
      )
        .map((post: FeedPost): RSSFeedItem => ({
          description: post.entry.data.description,
          link: getAbsoluteLocaleUrl(feed.locale, `${blogPath}/${post.slug}`),
          pubDate: post.entry.data.date,
          title: post.entry.data.title,
        })),
      // フィードの元のページとして載る URL。トップページではなく、その言語のブログの一覧を指す
      site: getAbsoluteLocaleUrl(feed.locale),
      title: feed.title,
    });
  },
  getStaticPaths = (): GetStaticPathsResult =>
    Object.entries(indexSummary).map(
      ([locale, summary]: readonly [string, Summary]): GetStaticPathsItem => ({
        params: { locale },
        props: { description: summary.description, locale, title: summary.title },
      }),
    );
