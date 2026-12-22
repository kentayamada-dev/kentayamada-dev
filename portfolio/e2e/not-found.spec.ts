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
const heading = /<html lang="(?<lang>[^"]+)".*?<title>(?<title>[^<]+)<\/title>/gsv,
  readHeadings = (html: string): Heading[] =>
    [...html.matchAll(heading)].map(({ groups: { lang = "", title = "" } = {} }): Heading => ({
      lang,
      title,
    }));

test.describe("存在しない URL", { tag: "@pages" }, (): void => {
  test("/ja/ の下では日本語の、ほかでは英語の 404 のページを、ステータス 404 で返す", async ({
    request,
  }): Promise<void> => {
    const paths = ["/no-such-page", "/ja/no-such-page", "/en/no-such-page"],
      replies = await Promise.all(
        paths.map(async (path): Promise<Answer> => {
          const response = await request.get(path);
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
