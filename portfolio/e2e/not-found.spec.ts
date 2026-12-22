import { expect, test } from "@playwright/test";

interface Answer {
  readonly path: string;
  readonly status: string;
  readonly titles: readonly string[];
}

// ページの <title> の中身。書く文には、HTML でエスケープする文字が入らない
const pageTitle = /<title>(?<text>[^<]+)<\/title>/gv,
  readTitles = (html: string): string[] =>
    [...html.matchAll(pageTitle)].map(({ groups: { text = "" } = {} }): string => text);

test.describe("存在しない URL", { tag: "@pages" }, (): void => {
  test("言語のディレクトリのなかでも外でも、404 のページをステータス 404 で返す", async ({
    request,
  }): Promise<void> => {
    const paths = ["/no-such-page", "/ja/no-such-page", "/en/no-such-page"],
      replies = await Promise.all(
        paths.map(async (path): Promise<Answer> => {
          const response = await request.get(path);
          return {
            path,
            status: String(response.status()),
            titles: readTitles(await response.text()),
          };
        }),
      );

    expect.soft(replies).toStrictEqual([
      { path: "/no-such-page", status: "404", titles: ["404 Page not found"] },
      { path: "/ja/no-such-page", status: "404", titles: ["404 Page not found"] },
      { path: "/en/no-such-page", status: "404", titles: ["404 Page not found"] },
    ]);
  });
});
