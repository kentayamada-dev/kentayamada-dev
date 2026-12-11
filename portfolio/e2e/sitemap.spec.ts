import { URL } from "node:url";

import { expect, test } from "@playwright/test";

// <loc> の中身の URL を取り出す。載る URL には、XML でエスケープする文字が入らない
const loc = /<loc>(?<url>[^<]+)<\/loc>/gv,
  readLocs = (xml: string): string[] =>
    [...xml.matchAll(loc)].map(({ groups }): string => groups?.url ?? "");

test.describe("サイトマップ", { tag: "@pages" }, (): void => {
  test("robots.txt が指すサイトマップに、言語のページだけが載り、/ は載らない", async ({
    request,
  }): Promise<void> => {
    const index = await request.get("/sitemap-index.xml"),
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
      .toBe("User-agent: *\nAllow: /\nSitemap: https://kentayamada.dev/sitemap-index.xml\n");
    expect.soft(sitemaps).toStrictEqual(["https://kentayamada.dev/sitemap-0.xml"]);
    expect
      .soft(urls.flat().toSorted((left, right): number => left.localeCompare(right)))
      .toStrictEqual(["https://kentayamada.dev/en/", "https://kentayamada.dev/ja/"]);
  });
});
