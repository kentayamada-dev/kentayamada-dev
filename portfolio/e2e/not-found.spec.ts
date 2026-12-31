import { expect, test } from "@playwright/test";

interface Heading {
  readonly lang: string;
  readonly title: string;
}

interface Answer {
  readonly headings: readonly Heading[];
  readonly path: string;
  readonly status: string;
}

// ページの <html> の lang と、<title> の中身。書く文には、HTML でエスケープする文字が入らない
const heading = /<html[^>]* lang="(?<lang>[^"]+)".*?<title>(?<title>[^<]+)<\/title>/gsv,
  // Worker が動くと、Astro が末尾にスラッシュを付けた URL へ移してから 404 を返す。Worker を動かさずに返すことを確かめるため、移す先を追わない
  // https://github.com/withastro/astro/blob/astro%407.4.14/packages/astro/src/core/routing/trailing-slash-handler.ts#L77-L79
  noRedirects = 0,
  readHeadings = (html: string): Heading[] =>
    [...html.matchAll(heading)].map(({ groups: { lang = "", title = "" } = {} }): Heading => ({
      lang,
      title,
    }));

test.describe("存在しない URL", { tag: "@pages" }, (): void => {
  test("/ja/ の下では日本語の、ほかでは英語の 404 のページを、Worker を動かさずにステータス 404 で返す", async ({
    request,
  }): Promise<void> => {
    const paths = ["/no-such-page", "/ja/no-such-page", "/en/no-such-page"],
      replies = await Promise.all(
        paths.map(async (path): Promise<Answer> => {
          const response = await request.get(path, { maxRedirects: noRedirects });
          return {
            headings: readHeadings(await response.text()),
            path,
            status: String(response.status()),
          };
        }),
      );

    expect.soft(replies).toStrictEqual([
      {
        headings: [{ lang: "en", title: "404 Page not found" }],
        path: "/no-such-page",
        status: "404",
      },
      {
        headings: [{ lang: "ja", title: "404 ページが見つかりません" }],
        path: "/ja/no-such-page",
        status: "404",
      },
      {
        headings: [{ lang: "en", title: "404 Page not found" }],
        path: "/en/no-such-page",
        status: "404",
      },
    ]);
  });
});
