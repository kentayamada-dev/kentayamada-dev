import { URL } from "node:url";

import { expect, test } from "@playwright/test";

import { searchablePages } from "./built-pages.ts";

interface PageCanonicals {
  readonly canonicals: readonly string[];
  readonly path: string;
}

// ページが指す正規の URL を返す。<link> は Playwright の link の role を持たないため、ページのなかで読む。
// ページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
const readCanonicals = (): string[] =>
  [...globalThis.document.querySelectorAll<HTMLLinkElement>("link[rel=canonical]")].map(
    ({ href }): string => href,
  );

// 相対の URL は Lighthouse が受け付けないため、本番のドメインつきの URL を指すことを見る
// https://github.com/GoogleChrome/lighthouse/blob/v13.8.0/core/audits/seo/canonical.js#L134-L140
test.describe("正規の URL（canonical）", { tag: "@pages" }, (): void => {
  test("500 のページを除くどのページも、本番のドメインつきの自身の URL を 1 つだけ指す", async ({
    context,
  }): Promise<void> => {
    const found = await Promise.all(
      searchablePages.map(async ({ path }): Promise<PageCanonicals> => {
        const tab = await context.newPage();
        await tab.goto(path);
        return { canonicals: await tab.evaluate(readCanonicals), path };
      }),
    );

    expect.soft(found).toStrictEqual(
      searchablePages.map(({ path }): PageCanonicals => ({
        canonicals: [new URL(path, "https://kentayamada.dev").href],
        path,
      })),
    );
  });
});
