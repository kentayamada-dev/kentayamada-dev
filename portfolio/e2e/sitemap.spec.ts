import { URL } from "node:url";

import { expect, test } from "@playwright/test";

import { searchablePages } from "./built-pages.ts";

// サイトマップの <loc> の中身の URL。載る URL には、XML でエスケープする文字が入らない
const loc = /<loc>(?<url>[^<]+)<\/loc>/gv,
  readLocs = (xml: string): string[] =>
    [...xml.matchAll(loc)].map(({ groups: { url = "" } = {} }): string => url);

// / と 404 のページはリクエストごとに描き、ビルドで HTML を作らないため、searchablePages に入らない。サイトマップに載れば、ここで落ちる
test.describe("サイトマップ", { tag: "@pages" }, (): void => {
  test("robots.txt が指すサイトマップに、500 のページを除いてビルドしたページがすべて載り、/ と 404 のページは載らない", async ({
    request,
  }): Promise<void> => {
    const built = searchablePages.map(
        ({ path }): string => new URL(path, "https://kentayamada.dev").href,
      ),
      index = await request.get("/sitemap-index.xml"),
      robots = await request.get("/robots.txt"),
      sitemaps = readLocs(await index.text()),
      urls = await Promise.all(
        sitemaps.map(async (sitemap): Promise<string[]> => {
          // 載る URL は本番のドメインつきなので、テストのサーバーからはパスで取る
          const response = await request.get(new URL(sitemap).pathname);
          return readLocs(await response.text());
        }),
      );

    expect
      .soft(await robots.text())
      // 1 つの文字列に書くと、lychee が URL の直後の \n を URL に含めて切り出し、リンク切れと報告するため、行で分ける
      .toBe(
        [
          "User-agent: *",
          "Allow: /",
          "Sitemap: https://kentayamada.dev/sitemap-index.xml",
          "",
        ].join("\n"),
      );
    expect.soft(sitemaps).toStrictEqual(["https://kentayamada.dev/sitemap-0.xml"]);
    expect.soft(new Set(urls.flat())).toStrictEqual(new Set(built));
  });
});
