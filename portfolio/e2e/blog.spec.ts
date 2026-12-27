import { AxeBuilder } from "@axe-core/playwright";
import { devices, expect, test } from "@playwright/test";

import { axeRules } from "./axe-rules.ts";
import { pages } from "./built-pages.ts";

type Entry = readonly [href: string | null, text: string];

interface PageEntries {
  readonly entries: readonly Entry[];
  readonly path: string;
}

interface PageLinks {
  readonly links: readonly (string | null)[];
  readonly path: string;
}

// 記事を足すか消すか書き換えても直さずに済むよう、記事はビルドしたページから集め、記事の名前や文をテストに書かない
const articlesUnder = (blog: string): string[] =>
    pages
      .map(({ path }): string => path)
      .filter((path): boolean => path.startsWith(blog) && path !== blog),
  // canScroll と readPageHeight はページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
  canScroll = (): boolean => {
    const { document: doc, innerHeight } = globalThis;
    return doc.documentElement.scrollHeight > innerHeight;
  },
  // 同じ記事が 2 回並んだときも気づけるよう、重複を残して比べる
  inOrder = (links: readonly (string | null)[]): (string | null)[] =>
    links.toSorted((left, right): number => String(left).localeCompare(String(right))),
  readCurrentLinks = (
    elements: readonly Readonly<Pick<Element, "ariaCurrent" | "textContent">>[],
  ): string[] =>
    elements
      .filter(({ ariaCurrent }): boolean => ariaCurrent === "location")
      .map(({ textContent }): string => textContent.trim()),
  readHeadings = (
    elements: readonly Readonly<Pick<Element, "id" | "tagName" | "textContent">>[],
  ): Entry[] =>
    elements
      .filter(({ tagName }): boolean => tagName === "H2" || tagName === "H3")
      .map(({ id, textContent }): Entry => [`#${id}`, textContent.trim()]),
  readHrefs = (elements: readonly Readonly<Pick<Element, "getAttribute">>[]): (string | null)[] =>
    elements.map((element): string | null => element.getAttribute("href")),
  // フォントを読み込むと文字の幅が変わり、行の数も変わることがあるため、読み込みを待ってから測る
  readPageHeight = async (): Promise<number> => {
    const { document: doc } = globalThis;
    await doc.fonts.ready;
    return doc.documentElement.scrollHeight;
  },
  readTexts = (elements: readonly Readonly<Pick<Element, "textContent">>[]): string[] =>
    elements.map(({ textContent }): string => textContent.trim()),
  readTocLinks = (
    elements: readonly Readonly<Pick<Element, "getAttribute" | "textContent">>[],
  ): Entry[] =>
    elements.map((element): Entry => [element.getAttribute("href"), element.textContent.trim()]),
  [firstArticle = ""] = articlesUnder("/ja/blog/");

test.describe("ブログの記事", { tag: "@pages" }, (): void => {
  test("どの言語の一覧も、その言語のすべての記事だけにリンクする", async ({
    context,
  }): Promise<void> => {
    const blogs = ["/ja/blog/", "/en/blog/"],
      lists = await Promise.all(
        blogs.map(async (path): Promise<PageLinks> => {
          const tab = await context.newPage();
          await tab.goto(path);
          return {
            links: inOrder(await tab.getByRole("main").getByRole("link").evaluateAll(readHrefs)),
            path,
          };
        }),
      );

    expect
      .soft(lists)
      .toStrictEqual(
        blogs.map((path): PageLinks => ({ links: inOrder(articlesUnder(path)), path })),
      );
  });

  test("どの記事の言語のメニューも、すべての言語の同じ記事にリンクする", async ({
    context,
  }): Promise<void> => {
    const articles = articlesUnder("/ja/blog/"),
      menus = await Promise.all(
        articles.map(async (path): Promise<PageLinks> => {
          const tab = await context.newPage();
          await tab.goto(path);
          await tab.getByRole("button", { name: "言語" }).click();
          return {
            links: inOrder(await tab.getByRole("menuitemradio").evaluateAll(readHrefs)),
            path,
          };
        }),
      );

    expect.soft(menus).toStrictEqual(
      articles.map((path): PageLinks => ({
        links: inOrder([path, path.replace("/ja/", "/en/")]),
        path,
      })),
    );
  });
});

test.describe("記事の目次", { tag: "@pages" }, (): void => {
  test("広い画面では、どの記事でも、本文の見出し 2 と 3 に順にリンクする", async ({
    context,
  }): Promise<void> => {
    const articles = [...articlesUnder("/ja/blog/"), ...articlesUnder("/en/blog/")],
      found = await Promise.all(
        articles.map(async (path): Promise<readonly [toc: PageEntries, body: PageEntries]> => {
          const tab = await context.newPage(),
            titles = tab.getByRole("article").getByRole("heading");
          await tab.setViewportSize(devices["Desktop Chrome"].viewport);
          await tab.goto(path);
          return [
            {
              entries: await tab.getByTestId("toc").getByRole("link").evaluateAll(readTocLinks),
              path,
            },
            { entries: await titles.evaluateAll(readHeadings), path },
          ];
        }),
      );

    expect
      .soft(found.map(([toc]): PageEntries => toc))
      .toStrictEqual(found.map(([, body]): PageEntries => body));
  });

  test("画面が xl より狭いときは隠す", async ({ page }): Promise<void> => {
    await page.setViewportSize(devices["iPad Mini landscape"].viewport);
    await page.goto(firstArticle);

    await expect.soft(page.getByTestId("toc")).toBeHidden();
  });
});

test.describe("記事の目次が示す、いまの見出し", { tag: "@pages" }, (): void => {
  // 最後の見出しは、下までスクロールしても窓の上に届かないことがあり、位置だけで決めると前の見出しがいまの見出しになる
  test("最初と最後のどちらの見出しを選んでも、選んだ見出しだけをいまの見出しにする", async ({
    page,
  }): Promise<void> => {
    await page.setViewportSize(devices["Desktop Chrome"].viewport);
    await page.goto(firstArticle);
    const contents = page.getByTestId("toc"),
      links = contents.getByRole("link"),
      names = await links.evaluateAll(readTexts),
      readCurrent = async (): Promise<string[]> => {
        const current = await links.evaluateAll(readCurrentLinks);
        return current;
      },
      [first = ""] = names,
      [last = ""] = names.toReversed();

    await expect.poll(readCurrent).toStrictEqual([]);

    await contents.getByRole("link", { exact: true, name: last }).click();

    await expect.poll(readCurrent).toStrictEqual([last]);

    await contents.getByRole("link", { exact: true, name: first }).click();

    await expect.poll(readCurrent).toStrictEqual([first]);
  });
});

test.describe("スクロールしない記事の目次が示す、いまの見出し", { tag: "@pages" }, (): void => {
  // 短い記事では、どの見出しを選んでもスクロールの位置が変わらず、位置だけで決めると、いまの見出しがなくなる。
  // 記事の長さによらずに確かめられるよう、ページの全体が入る高さまで窓を広げる
  test("最初と最後のどちらの見出しを選んでも、選んだ見出しだけをいまの見出しにする", async ({
    page,
  }): Promise<void> => {
    await page.setViewportSize(devices["Desktop Chrome"].viewport);
    await page.goto(firstArticle);
    await page.setViewportSize({
      height: await page.evaluate(readPageHeight),
      width: devices["Desktop Chrome"].viewport.width,
    });
    const contents = page.getByTestId("toc"),
      links = contents.getByRole("link"),
      names = await links.evaluateAll(readTexts),
      readCurrent = async (): Promise<string[]> => {
        const current = await links.evaluateAll(readCurrentLinks);
        return current;
      },
      [first = ""] = names,
      [last = ""] = names.toReversed();

    expect.soft(await page.evaluate(canScroll)).toBe(false);
    await expect.poll(readCurrent).toStrictEqual([]);

    await contents.getByRole("link", { exact: true, name: last }).click();

    await expect.poll(readCurrent).toStrictEqual([last]);

    await contents.getByRole("link", { exact: true, name: first }).click();

    await expect.poll(readCurrent).toStrictEqual([first]);
  });
});

test.describe("記事の目次のアクセシビリティ", { tag: "@pages" }, (): void => {
  // 狭い画面では隠れていて、ページ全体の検査では調べられないため、見える状態で検査する。このテストをやめるときは、e2e/pages.spec.ts で目次を検査から外すのもやめる
  test("いまの見出しを示した状態で、ライトとダークの配色で、アクセシビリティの違反がない", async ({
    page,
  }): Promise<void> => {
    await page.setViewportSize(devices["Desktop Chrome"].viewport);
    await page.goto(firstArticle);
    const contents = page.getByTestId("toc"),
      inspect = async (colorScheme: "dark" | "light"): ReturnType<AxeBuilder["analyze"]> => {
        await page.emulateMedia({ colorScheme });
        return new AxeBuilder({ page })
          .include("[data-testid=toc]")
          .options({ rules: axeRules })
          .analyze();
      },
      [first = ""] = await contents.getByRole("link").evaluateAll(readTexts),
      link = contents.getByRole("link", { exact: true, name: first });
    await link.click();

    await expect.soft(link).toHaveAttribute("aria-current", "location");

    expect.soft(await inspect("light"), "ライト").toMatchObject({ incomplete: [], violations: [] });
    expect.soft(await inspect("dark"), "ダーク").toMatchObject({ incomplete: [], violations: [] });
  });
});
