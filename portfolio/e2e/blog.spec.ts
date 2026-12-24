import { AxeBuilder } from "@axe-core/playwright";
import { devices, expect, test } from "@playwright/test";

import { axeRules } from "./axe-rules.ts";
import { pages } from "./built-pages.ts";

interface Entry {
  readonly hash: string;
  readonly text: string;
}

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
  // 同じ記事が 2 回並んだときも気づけるよう、重複を残して比べる
  inOrder = (links: readonly (string | null)[]): (string | null)[] =>
    links.toSorted((left, right): number => String(left).localeCompare(String(right))),
  readHeadings = (elements: readonly Readonly<Pick<Element, "id" | "textContent">>[]): Entry[] =>
    elements.map(({ id, textContent }): Entry => ({ hash: `#${id}`, text: textContent.trim() })),
  readHrefs = (elements: readonly Readonly<Pick<Element, "getAttribute">>[]): (string | null)[] =>
    elements.map((element): string | null => element.getAttribute("href")),
  readTocLinks = (
    elements: readonly Readonly<Pick<Element, "getAttribute" | "textContent">>[],
  ): Entry[] =>
    elements.map((element): Entry => ({
      hash: element.getAttribute("href") ?? "",
      text: element.textContent.trim(),
    }));

test.describe("名前の下のブログへのリンク", { tag: "@pages" }, (): void => {
  test("広い画面では、サイドバーから押すとブログに移り、いまのページだと示す", async ({
    page,
  }): Promise<void> => {
    const link = page.getByRole("link", { exact: true, name: "ブログ" });
    await page.setViewportSize(devices["Desktop Chrome"].viewport);
    await page.goto("/ja/");

    await expect.soft(link).not.toHaveAttribute("aria-current");

    await link.click();

    await expect.soft(page).toHaveURL("/ja/blog/");
    await expect.soft(link).toHaveAttribute("aria-current", "page");
  });

  // 閉じたドロワーは画面の外に残るため、リンクを隠さないと、キーボードで画面の外のリンクに移ってしまう
  test("狭い画面では、ドロワーを閉じているあいだは隠し、開くと押せる", async ({
    page,
  }): Promise<void> => {
    const link = page.getByRole("link", { exact: true, name: "ブログ" });
    await page.setViewportSize(devices["Pixel 10"].viewport);
    await page.goto("/ja/");

    await expect.soft(link).toBeHidden();

    await page.getByRole("button", { name: "プロフィール" }).click();
    await link.click();

    await expect.soft(page).toHaveURL("/ja/blog/");
  });
});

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
          const tab = await context.newPage();
          await tab.setViewportSize(devices["Desktop Chrome"].viewport);
          await tab.goto(path);
          return [
            {
              entries: await tab.getByTestId("toc").getByRole("link").evaluateAll(readTocLinks),
              path,
            },
            {
              entries: await tab.locator("article :is(h2, h3)").evaluateAll(readHeadings),
              path,
            },
          ];
        }),
      );

    expect
      .soft(found.map(([toc]): PageEntries => toc))
      .toStrictEqual(found.map(([, body]): PageEntries => body));
  });

  test("画面が xl より狭いときは隠す", async ({ page }): Promise<void> => {
    const [article = ""] = articlesUnder("/ja/blog/");
    await page.setViewportSize(devices["iPad Mini landscape"].viewport);
    await page.goto(article);

    await expect.soft(page.getByTestId("toc")).toBeHidden();
  });

  // 最後の見出しは、下までスクロールしても窓の上に届かないことがあり、位置だけで決めると前の見出しがいまの見出しになる
  test("最初と最後のどちらの見出しを選んでも、選んだ見出しだけをいまの見出しにする", async ({
    page,
  }): Promise<void> => {
    const [article = ""] = articlesUnder("/ja/blog/"),
      links = page.getByTestId("toc").getByRole("link"),
      current = links.and(page.locator("[aria-current=location]"));
    await page.setViewportSize(devices["Desktop Chrome"].viewport);
    await page.goto(article);

    await expect.soft(current).toHaveCount(0);

    await links.last().click();

    await expect.soft(current).toHaveCount(1);
    await expect.soft(links.last()).toHaveAttribute("aria-current", "location");

    await links.first().click();

    await expect.soft(current).toHaveCount(1);
    await expect.soft(links.first()).toHaveAttribute("aria-current", "location");
  });

  // 狭い画面では隠れていて、ページ全体の検査では調べられないため、見える状態で検査する。このテストをやめるときは、e2e/pages.spec.ts で目次を検査から外すのもやめる
  test("いまの見出しを示した状態で、ライトとダークの配色で、アクセシビリティの違反がない", async ({
    page,
  }): Promise<void> => {
    const [article = ""] = articlesUnder("/ja/blog/"),
      inspect = async (colorScheme: "dark" | "light"): ReturnType<AxeBuilder["analyze"]> => {
        await page.emulateMedia({ colorScheme });
        return new AxeBuilder({ page })
          .include("[data-testid=toc]")
          .options({ rules: axeRules })
          .analyze();
      },
      link = page.getByTestId("toc").getByRole("link").first();
    await page.setViewportSize(devices["Desktop Chrome"].viewport);
    await page.goto(article);
    await link.click();

    await expect.soft(link).toHaveAttribute("aria-current", "location");

    expect
      .soft(await inspect("light"), "ライト")
      .toMatchObject({ incomplete: [], violations: [] });
    expect.soft(await inspect("dark"), "ダーク").toMatchObject({ incomplete: [], violations: [] });
  });
});
