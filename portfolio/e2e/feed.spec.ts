import { URL } from "node:url";

import { devices, expect, test } from "@playwright/test";

import { searchablePages } from "./built-pages.ts";

interface Feed {
  readonly dated: number;
  readonly languages: readonly string[];
  readonly links: readonly string[];
  readonly titles: readonly string[];
  readonly urls: readonly string[];
}

interface PageFeeds {
  readonly feeds: readonly string[];
  readonly path: string;
}

// ページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
// フィードの XML から、公開日を日付として読める記事の数・言語・元のページと、記事のタイトルと URL を取り出す
const readFeed = (xml: string): Feed => {
    const feed = new globalThis.DOMParser().parseFromString(xml, "application/xml"),
      textsOf = (name: string): string[] =>
        [...feed.querySelectorAll(`rss > channel > ${name}`)].map(
          ({ textContent }): string => textContent,
        ),
      valid = textsOf("item > pubDate").filter((date): boolean => !Number.isNaN(Date.parse(date)));
    return {
      dated: valid.length,
      languages: textsOf("language"),
      links: textsOf("link"),
      titles: textsOf("item > title"),
      urls: textsOf("item > link"),
    };
  },
  // ページが <head> で指すフィードを返す。<link> は Playwright の link の role を持たないため、ページのなかで読む
  readFeeds = (): string[] =>
    [
      ...globalThis.document.querySelectorAll<HTMLLinkElement>(
        "link[rel=alternate][type='application/rss+xml']",
      ),
    ].map(({ href }): string => href),
  // 要素の下端から、画面の下端までの距離を返す
  readGap = (element: Readonly<Pick<Element, "getBoundingClientRect">>): string => {
    const {
        document: {
          documentElement: { clientHeight },
        },
      } = globalThis,
      { bottom } = element.getBoundingClientRect();
    return `${String(clientHeight - bottom)}px`;
  },
  // ブログの一覧に並ぶ記事から、その言語のフィードに載るはずの内容を作る
  readListed = (locale: string): Feed => {
    const anchors = [...globalThis.document.querySelectorAll<HTMLAnchorElement>("main a")],
      site = "https://kentayamada.dev";
    return {
      dated: anchors.length,
      languages: [locale],
      links: [new globalThis.URL(`/${locale}/blog/`, site).href],
      titles: anchors.map(({ textContent }): string => textContent.trim()),
      urls: anchors.map(({ pathname }): string => new globalThis.URL(pathname, site).href),
    };
  };

test.describe("ブログの RSS フィード", { tag: "@pages" }, (): void => {
  test("どの言語のフィードにも、その言語のブログの一覧と同じ記事が、同じ順に載る", async ({
    context,
    request,
  }): Promise<void> => {
    const reports = await Promise.all(
      ["ja", "en"].map(async (locale): Promise<readonly [found: Feed, listed: Feed]> => {
        const response = await request.get(`/${locale}/rss.xml`),
          tab = await context.newPage();
        await tab.goto(`/${locale}/blog/`);
        return [
          await tab.evaluate(readFeed, await response.text()),
          await tab.evaluate(readListed, locale),
        ];
      }),
    );

    expect
      .soft(reports.map(([found]): Feed => found))
      .toStrictEqual(reports.map(([, listed]): Feed => listed));
  });

  // 指す先が違っても、ページの見た目は変わらず、開くだけでは気づけないため
  test("エラーのページを除くどのページも、そのページの言語のフィードを 1 つだけ指す", async ({
    context,
  }): Promise<void> => {
    const found = await Promise.all(
      searchablePages.map(async ({ path }): Promise<PageFeeds> => {
        const tab = await context.newPage();
        await tab.goto(path);
        return { feeds: await tab.evaluate(readFeeds), path };
      }),
    );

    expect.soft(found).toStrictEqual(
      searchablePages.map(({ path }): PageFeeds => {
        const [, locale = ""] = path.split("/");
        return { feeds: [new URL(`/${locale}/rss.xml`, "https://kentayamada.dev").href], path };
      }),
    );
  });
});

test.describe("サイドバーの RSS フィードへのリンク", { tag: "@pages" }, (): void => {
  test("広い画面では、開いているページの言語のフィードへのリンクを、画面の下端に置く", async ({
    page,
  }): Promise<void> => {
    const link = page.getByRole("link", { exact: true, name: "RSS" });
    await page.setViewportSize(devices["Desktop Chrome"].viewport);
    await page.goto("/en/");

    await expect.soft(link).toHaveAttribute("href", "/en/rss.xml");
    // サイドバーの下の余白。src/components/header.astro の sidebar の余白を変えるときは、合わせる
    expect.soft(await link.evaluate(readGap)).toBe("16px");
  });
});
