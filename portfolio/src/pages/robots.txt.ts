import type { APIRoute } from "astro";

export const GET: APIRoute = (): Response => {
  // @astrojs/sitemap が既定の名前で書き出す索引のファイルを指す。astro.config.ts の sitemap() に filenameBase を渡すときは、ここも合わせる
  // https://github.com/withastro/astro/blob/%40astrojs/sitemap%403.7.7/packages/integrations/sitemap/src/config-defaults.ts#L4 https://github.com/withastro/astro/blob/%40astrojs/sitemap%403.7.7/packages/integrations/sitemap/src/index.ts#L118
  const sitemap = new URL("sitemap-index.xml", import.meta.env.SITE);
  return new Response(`User-agent: *\nAllow: /\nSitemap: ${sitemap.href}\n`);
};
