import type { APIRoute } from "astro";

import { sitemapBase } from "@/build-names.ts";

export const GET: APIRoute = (): Response => {
  // @astrojs/sitemap が書き出す索引のファイルを指す
  // https://github.com/withastro/astro/blob/%40astrojs/sitemap%403.7.7/packages/integrations/sitemap/src/index.ts#L118
  const sitemap = new URL(`${sitemapBase}-index.xml`, import.meta.env.SITE);
  return new Response(`User-agent: *\nAllow: /\nSitemap: ${sitemap.href}\n`);
};
