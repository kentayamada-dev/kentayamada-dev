import type { RSSFeedItem } from "@astrojs/rss";
import rss from "@astrojs/rss";
import type { APIRoute, GetStaticPathsItem, GetStaticPathsResult } from "astro";
import { getAbsoluteLocaleUrl } from "astro:i18n";

import { blogPath, indexSummary } from "@/blog.ts";
import { getPosts } from "@/posts.ts";

interface Props {
  readonly description: string;
  readonly locale: string;
  readonly title: string;
}

export const GET: APIRoute<Props> = async (context): Promise<Response> => {
    const feed = context.props,
      posts = await getPosts();
    return rss({
      customData: `<language>${feed.locale}</language>`,
      description: feed.description,
      items: posts
        .filter((post): boolean => post.locale === feed.locale)
        .map((post): RSSFeedItem => ({
          description: post.entry.data.description,
          link: getAbsoluteLocaleUrl(feed.locale, `${blogPath}/${post.slug}`),
          pubDate: post.entry.data.date,
          title: post.entry.data.title,
        })),
      // フィードの元のページとして載る URL。トップページではなく、その言語のブログの一覧を指す
      site: getAbsoluteLocaleUrl(feed.locale, blogPath),
      title: feed.title,
    });
  },
  getStaticPaths = (): GetStaticPathsResult =>
    Object.entries(indexSummary).map(([locale, summary]): GetStaticPathsItem => ({
      params: { locale },
      props: { description: summary.description, locale, title: summary.title },
    }));
