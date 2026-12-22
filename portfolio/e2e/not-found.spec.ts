import { URL } from "node:url";

import { expect, test } from "@playwright/test";

interface Attempt {
  readonly chosen: string;
  readonly language: string;
  readonly path: string;
}

interface Answer {
  readonly status: string;
  readonly titles: readonly string[];
  readonly vary: string | undefined;
}

// ページの <title> の中身。書く文には、HTML でエスケープする文字が入らない
const pageTitle = /<title>(?<text>[^<]+)<\/title>/gv,
  readTitles = (html: string): string[] =>
    [...html.matchAll(pageTitle)].map(({ groups: { text = "" } = {} }): string => text);

test.describe("存在しない URL", { tag: "@i18n" }, (): void => {
  test("見る人の言語を URL・選んだ言語・ブラウザの言語の順に選び、404 のページを返す", async ({
    request,
  }): Promise<void> => {
    const attempts: readonly Attempt[] = [
        { chosen: "ja", language: "ja", path: "/en/no-such-page" },
        { chosen: "en", language: "en", path: "/ja/no-such-page" },
        { chosen: "en", language: "ja", path: "/no-such-page" },
        { chosen: "ja", language: "en", path: "/no-such-page" },
        // 対応していない fr は、選んだ言語としても、ブラウザの言語としても使わない
        { chosen: "fr", language: "en-US", path: "/no-such-page" },
        { chosen: "fr", language: "fr", path: "/no-such-page" },
      ],
      found = await Promise.all(
        attempts.map(async ({ chosen, language, path }): Promise<Answer> => {
          const response = await request.get(path, {
              headers: { "Accept-Language": language, Cookie: `__Host-locale=${chosen}` },
            }),
            { vary } = response.headers();
          return {
            status: String(response.status()),
            titles: readTitles(await response.text()),
            vary,
          };
        }),
      );

    expect.soft(found).toStrictEqual([
      { status: "404", titles: ["404 Page not found"], vary: "Accept-Language, Cookie" },
      { status: "404", titles: ["404 ページが見つかりません"], vary: "Accept-Language, Cookie" },
      { status: "404", titles: ["404 Page not found"], vary: "Accept-Language, Cookie" },
      { status: "404", titles: ["404 ページが見つかりません"], vary: "Accept-Language, Cookie" },
      { status: "404", titles: ["404 Page not found"], vary: "Accept-Language, Cookie" },
      { status: "404", titles: ["404 ページが見つかりません"], vary: "Accept-Language, Cookie" },
    ]);
  });
});

// ヘッダーの画像は、ビルドしたページでは変換したファイルから、404 のページでは Worker から届き、届け方が違うため、404 のページでも見る
test.describe("404 のページが読み込むファイル", { tag: "@pages" }, (): void => {
  test("ページ自身のほかに、読み込めないものがない", async ({ page }): Promise<void> => {
    const failed: string[] = [];
    page.on("response", (response): void => {
      if (!response.ok()) {
        failed.push(`${String(response.status())} ${new URL(response.url()).pathname}`);
      }
    });
    page.on("requestfailed", (request): void => {
      failed.push(`読み込めない: ${request.url()}`);
    });
    await page.goto("/ja/no-such-page");

    expect.soft(failed).toStrictEqual(["404 /ja/no-such-page"]);
  });
});
