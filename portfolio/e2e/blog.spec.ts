import { devices, expect, test } from "@playwright/test";

import { pages } from "./built-pages.ts";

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
  readHrefs = (elements: readonly Readonly<Pick<Element, "getAttribute">>[]): (string | null)[] =>
    elements.map((element): string | null => element.getAttribute("href"));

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
