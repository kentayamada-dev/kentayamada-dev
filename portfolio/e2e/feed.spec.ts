import { URL } from "node:url";

import { devices, expect, test } from "@playwright/test";

import { searchablePages } from "./built-pages.ts";

interface Article {
  readonly title: string;
  readonly url: string;
}

interface Feed {
  readonly articles: readonly Article[];
  readonly language: string;
  readonly link: string;
  readonly undated: readonly string[];
}

interface PageFeeds {
  readonly feeds: readonly string[];
  readonly path: string;
}

// ページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
// 一覧に並ぶ記事のタイトルと URL を、並んでいる順に返す
const readArticles = (
    elements: readonly Readonly<Pick<Element, "getAttribute" | "textContent">>[],
  ): Article[] =>
    elements.map((element): Article => ({
      title: element.textContent.trim(),
      url: new globalThis.URL(element.getAttribute("href") ?? "", "https://kentayamada.dev").href,
    })),
  // フィードの XML から、記事・言語・元のページと、公開日を日付として読めない記事を取り出す
  readFeed = (xml: string): Feed => {
    const channel = new globalThis.DOMParser().parseFromString(xml, "application/xml"),
      items = [...channel.querySelectorAll("rss > channel > item")],
      textIn = (parent: Readonly<Pick<Element, "querySelector">>, selector: string): string =>
        parent.querySelector(selector)?.textContent ?? "";
    return {
      articles: items.map((item): Article => ({
        title: textIn(item, "title"),
        url: textIn(item, "link"),
      })),
      language: textIn(channel, "rss > channel > language"),
      link: textIn(channel, "rss > channel > link"),
      undated: items
        .filter((item): boolean => Number.isNaN(Date.parse(textIn(item, "pubDate"))))
        .map((item): string => textIn(item, "title")),
    };
  },
  // ページが <head> で指すフィードを返す。<link> は Playwright の link の role を持たないため、ページのなかで読む
  readFeeds = (): string[] =>
    [
      ...globalThis.document.querySelectorAll<HTMLLinkElement>(
        "link[rel=alternate][type='application/rss+xml']",
      ),
    ].map(({ href }): string => href);

test.describe("RSS フィード", { tag: "@pages" }, (): void => {
  test("どの言語のフィードにも、その言語のブログの一覧と同じ記事が、同じ順に載る", async ({
    context,
    request,
  }): Promise<void> => {
    const reports = await Promise.all(
      ["ja", "en"].map(async (locale): Promise<readonly [found: Feed, listed: Feed]> => {
        const blog = `/${locale}/blog/`,
          response = await request.get(`/${locale}/rss.xml`),
          tab = await context.newPage();
        await tab.goto(blog);
        return [
          await tab.evaluate(readFeed, await response.text()),
          {
            articles: await tab.getByRole("main").getByRole("link").evaluateAll(readArticles),
            language: locale,
            link: new URL(blog, "https://kentayamada.dev").href,
            undated: [],
          },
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

test.describe("RSS フィードへのリンク", { tag: "@pages" }, (): void => {
  test("広い画面では、開いているページの言語のフィードを指し、画面の下端に置く", async ({
    page,
  }): Promise<void> => {
    // サイドバーの下の余白。src/components/header.astro の sidebar の余白を変えるときは、合わせる
    const bottomPadding = 16,
      link = page.getByRole("link", { exact: true, name: "RSS" }),
      { viewport } = devices["Desktop Chrome"];
    await page.setViewportSize(viewport);
    await page.goto("/en/");

    await expect.soft(link).toHaveAttribute("href", "/en/rss.xml");

    const bottom = await link.evaluate((element): number => element.getBoundingClientRect().bottom);

    expect.soft(viewport.height - bottom).toBe(bottomPadding);
  });

  // 閉じたドロワーは画面の外に残るため、リンクを隠さないと、キーボードで画面の外のリンクに移ってしまう
  test("狭い画面では、ドロワーを閉じているあいだは隠し、開くと見せる", async ({
    page,
  }): Promise<void> => {
    const link = page.getByRole("link", { exact: true, name: "RSS" });
    await page.setViewportSize(devices["Pixel 10"].viewport);
    await page.goto("/ja/");

    await expect.soft(link).toBeHidden();

    await page.getByRole("button", { name: "プロフィール" }).click();

    await expect.soft(link).toBeVisible();
  });
});
