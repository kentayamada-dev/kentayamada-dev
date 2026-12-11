import type { APIRoute } from "astro";

// @astrojs/sitemap が既定の名前で書き出す索引のファイルを指す。astro.config.ts の sitemap() に filenameBase を渡すときは、ここも合わせる
// https://github.com/withastro/astro/blob/%40astrojs/sitemap%403.7.7/packages/integrations/sitemap/src/config-defaults.ts#L4 https://github.com/withastro/astro/blob/%40astrojs/sitemap%403.7.7/packages/integrations/sitemap/src/index.ts#L118
export const GET: APIRoute = ({ site }): Response =>
  new Response(`User-agent: *\nAllow: /\nSitemap: ${new URL("sitemap-index.xml", site).href}\n`);
