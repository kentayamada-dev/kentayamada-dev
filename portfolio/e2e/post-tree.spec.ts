import { devices, expect, test } from "@playwright/test";

import { pages } from "./built-pages.ts";
import { readHrefs } from "./read-hrefs.ts";

interface PageLinks {
  readonly links: readonly (string | null)[];
  readonly path: string;
}

interface ReturnedPage {
  readonly isOpenWhenLeaving: boolean;
  readonly path: string;
  readonly title: string;
}

// 記事を足すか消すか書き換えても直さずに済むよう、記事はビルドしたページから集め、記事の名前や文をテストに書かない
const articles = pages
    .map(({ path }): string => path)
    .filter((path): boolean => /\/blog\/./v.test(path)),
  blogs = ["/ja/blog/", "/en/blog/"],
  readCurrentHrefs = (
    elements: readonly Readonly<Pick<Element, "ariaCurrent" | "getAttribute">>[],
  ): (string | null)[] =>
    elements
      .filter(({ ariaCurrent }): boolean => ariaCurrent === "page")
      .map((element): string | null => element.getAttribute("href")),
  returnedPages: readonly ReturnedPage[] = [
    {
      isOpenWhenLeaving: false,
      path: "/ja/blog/",
      title: "ブログの一覧で閉じて移っても、「戻る」では開いておく",
    },
    // 「戻る」で既定の開け閉めに戻すと、既定で閉じておくページでは、自分で開いたツリーが閉じてしまう
    {
      isOpenWhenLeaving: true,
      path: "/ja/",
      title: "トップページで開いて移れば、「戻る」でも開いておく",
    },
  ];

test.describe("サイドバーの記事へのリンク", { tag: "@pages" }, (): void => {
  test.use({ viewport: devices["Desktop Chrome"].viewport });

  test("どの言語でも、ブログの一覧と同じ記事を、同じ順に並べる", async ({
    context,
  }): Promise<void> => {
    const found = await Promise.all(
      blogs.map(async (path): Promise<readonly [tree: PageLinks, list: PageLinks]> => {
        const tab = await context.newPage();
        await tab.goto(path);
        return [
          {
            links: await tab.getByTestId("post-tree").getByRole("link").evaluateAll(readHrefs),
            path,
          },
          { links: await tab.getByRole("main").getByRole("link").evaluateAll(readHrefs), path },
        ];
      }),
    );

    expect
      .soft(found.map(([tree]): PageLinks => tree))
      .toStrictEqual(found.map(([, list]): PageLinks => list));
  });

  // 閉じていると、リンクが役割で見つからず空になるため、開いていることも一緒に確かめられる
  test("どの記事でも、開いておき、その記事だけをいまのページだと示す", async ({
    context,
  }): Promise<void> => {
    const found = await Promise.all(
      articles.map(async (path): Promise<PageLinks> => {
        const tab = await context.newPage();
        await tab.goto(path);
        return {
          links: await tab.getByTestId("post-tree").getByRole("link").evaluateAll(readCurrentHrefs),
          path,
        };
      }),
    );

    expect.soft(found).toStrictEqual(articles.map((path): PageLinks => ({ links: [path], path })));
  });
});

test.describe("サイドバーの記事へのリンクの開け閉め", { tag: "@pages" }, (): void => {
  test.use({ viewport: devices["Desktop Chrome"].viewport });

  test("トップページでは閉じておき、矢印で開け閉めする", async ({ page }): Promise<void> => {
    const toggle = page.getByTestId("post-tree-toggle"),
      tree = page.getByTestId("post-tree");
    await page.goto("/ja/");

    await expect.soft(tree).toBeHidden();

    await toggle.click();

    await expect.soft(tree).toBeVisible();

    await toggle.click();

    await expect.soft(tree).toBeHidden();
  });

  test("トップページで開いて押すと、記事に移る", async ({ page }): Promise<void> => {
    await page.goto("/ja/");
    await page.getByTestId("post-tree-toggle").click();
    const links = page.getByTestId("post-tree").getByRole("link"),
      [link = links] = await links.all();
    await link.click();

    await expect.soft(page).toHaveURL(/\/ja\/blog\/.+/v);
  });
});

test.describe("サイドバーの記事へのリンクの開け閉めの引き継ぎ", { tag: "@pages" }, (): void => {
  test.use({ viewport: devices["Desktop Chrome"].viewport });

  test("ブログの一覧で開いていれば、プロジェクトに移っても開いておく", async ({
    page,
  }): Promise<void> => {
    await page.goto("/ja/blog/");
    await page.getByRole("link", { exact: true, name: "プロジェクト" }).click();

    await expect.soft(page).toHaveURL("/ja/projects/");
    await expect.soft(page.getByTestId("post-tree")).toBeVisible();
  });

  test("ブログの一覧で閉じると、開き直しても閉じておく", async ({ page }): Promise<void> => {
    const tree = page.getByTestId("post-tree");
    await page.goto("/ja/blog/");
    await page.getByTestId("post-tree-toggle").click();

    await expect.soft(tree).toBeHidden();

    await page.reload();

    await expect.soft(tree).toBeHidden();
  });

  // トップページで閉じているのは既定で、選んで閉じたのではないため、引き継がない
  test("トップページを見ただけなら、ブログの一覧は開いておく", async ({ page }): Promise<void> => {
    await page.goto("/ja/");
    await page.goto("/ja/blog/");

    await expect.soft(page.getByTestId("post-tree")).toBeVisible();
  });
});

test.describe("「戻る」で戻ったときの、記事へのリンクの開け閉め", { tag: "@pages" }, (): void => {
  test.use({ viewport: devices["Desktop Chrome"].viewport });

  for (const { isOpenWhenLeaving, path, title } of returnedPages) {
    test(title, async ({ page }): Promise<void> => {
      const tree = page.getByTestId("post-tree");
      await page.goto(path);
      await page.getByTestId("post-tree-toggle").click();
      await page.getByRole("link", { exact: true, name: "プロジェクト" }).click();

      await expect.soft(page).toHaveURL("/ja/projects/");
      await expect.soft(tree).toBeVisible({ visible: isOpenWhenLeaving });

      await page.goBack();

      await expect.soft(page).toHaveURL(path);
      await expect.soft(tree).toBeVisible();
    });
  }
});

test.describe("ドロワーの記事へのリンク", { tag: "@pages" }, (): void => {
  // 閉じたドロワーは画面の外に残るため、開いたままの記事へのリンクと矢印も隠さないと、キーボードで画面の外に移ってしまう
  test("狭い画面では、ドロワーを閉じているあいだは矢印と一緒に隠し、開くと見せる", async ({
    page,
  }): Promise<void> => {
    const toggle = page.getByTestId("post-tree-toggle"),
      tree = page.getByTestId("post-tree");
    await page.setViewportSize(devices["Pixel 10"].viewport);
    await page.goto("/ja/blog/");

    await expect.soft(toggle).toBeHidden();
    await expect.soft(tree).toBeHidden();

    await page.getByRole("button", { name: "プロフィール" }).click();

    await expect.soft(toggle).toBeVisible();
    await expect.soft(tree).toBeVisible();
  });
});
