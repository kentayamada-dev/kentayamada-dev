import { readFileSync } from "node:fs";

import { AxeBuilder } from "@axe-core/playwright";
import type { Locator, Page, ViewportSize } from "@playwright/test";
import { devices, expect, test } from "@playwright/test";

import { axeRules } from "./axe-rules.ts";
import { pages } from "./built-pages.ts";

interface Article {
  readonly markdown: string;
  readonly path: string;
  readonly source: string;
}

interface Place {
  readonly testId: string;
  readonly title: string;
  readonly viewport: ViewportSize;
}

// 記事を足すか消すか書き換えても直さずに済むよう、記事はビルドしたページから集め、記事の名前や文をテストに書かない
const articles: Article[] = [],
  // ボタンは画面の幅で 2 か所に出し分けるため、見えているほうだけを選ぶ
  findActions = (page: Readonly<Pick<Page, "getByTestId">>): Locator =>
    page.getByTestId("post-markdown").filter({ visible: true }),
  openWith = async (
    page: Readonly<Pick<Page, "addInitScript" | "goto">>,
    script: () => void,
    path: string,
  ): Promise<void> => {
    await page.addInitScript(script);
    await page.goto(path);
  },
  places: readonly Place[] = [
    {
      testId: "post-header",
      title: "狭い画面で、見出しの下に出すとき",
      viewport: devices["Pixel 10"].viewport,
    },
    {
      testId: "toc-column",
      title: "広い画面で、目次の下に出すとき",
      viewport: devices["Desktop Chrome"].viewport,
    },
  ],
  { path: post } = pages.find(({ path }): boolean => /^\/ja\/blog\/./v.test(path)) ?? { path: "" },
  // どちらもページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る。
  // クリップボードは同時に動くほかのテストと共有になるため、本物には書かせず、渡された文字を html に記録する
  recordCopy = (): void => {
    const { document: doc, navigator: nav } = globalThis;
    Object.defineProperty(nav, "clipboard", {
      value: {
        async writeText(text: string): Promise<void> {
          await Promise.resolve();
          doc.documentElement.dataset["written"] = text;
        },
      },
    });
  },
  // ブラウザがクリップボードへの書き込みを許可しない状態をまねて、拒否したことを html に記録する
  refuseCopy = (): void => {
    const { document: doc, navigator: nav } = globalThis;
    Object.defineProperty(nav, "clipboard", {
      value: {
        async writeText(): Promise<void> {
          await Promise.resolve();
          doc.documentElement.dataset["refused"] = "true";
          throw new Error("許可されていない");
        },
      },
    });
  };

for (const { path } of pages) {
  const [, locale = "", section = "", slug = ""] = path.split("/");
  if (section === "blog" && slug !== "") {
    articles.push({
      markdown: `/${locale}/blog/${slug}.md`,
      path,
      // 読むのは、ビルドしたページのもとになった記事だけのため
      // oxlint-disable-next-line security/detect-non-literal-fs-filename
      source: readFileSync(`src/content/blog/${slug}/${locale}.md`, "utf8"),
    });
  }
}

test.describe("狭い画面で、記事の Markdown をコピーするか開く", { tag: "@pages" }, (): void => {
  test.use({ viewport: devices["Pixel 10"].viewport });

  for (const { markdown, path, source } of articles) {
    test(path, async ({ page }): Promise<void> => {
      await openWith(page, recordCopy, path);
      const actions = findActions(page);
      await actions.getByRole("button").click();

      await expect.soft(page.getByRole("document")).toHaveAttribute("data-written", source);

      await actions.getByRole("link").click();

      // ダウンロードになると、ページを移らない
      await expect.soft(page).toHaveURL(markdown);
    });
  }
});

test.describe("サイトで配信する記事の Markdown", { tag: "@pages" }, (): void => {
  for (const { markdown, path, source } of articles) {
    test(markdown, async ({ request }): Promise<void> => {
      const response = await request.get(markdown);

      expect.soft(await response.text()).toBe(source);
      // 正規の URL として、同じ内容のページを指すことも見る
      expect.soft(response.headers()).toMatchObject({
        // テスト用のサーバーは、_headers に指定がなくても小文字の utf-8 を付ける。指定が効いていることを見分けるため、大文字で比べる
        // https://github.com/cloudflare/workers-sdk/blob/miniflare%405.20261217.1/packages/workers-shared/utils/helpers.ts#L22-L32
        "content-type": "text/markdown; charset=UTF-8",
        link: `<https://kentayamada.dev${path}>; rel="canonical"`,
      });
    });
  }
});

test.describe("広い画面で、目次の下に出すボタン", { tag: "@pages" }, (): void => {
  test.use({ viewport: devices["Desktop Chrome"].viewport });

  test("狭い画面と同じく、記事のファイルをそのままコピーする", async ({ page }): Promise<void> => {
    const [source = ""] = articles
      .filter(({ path }): boolean => path === post)
      .map((article): string => article.source);
    await openWith(page, recordCopy, post);
    await page.getByTestId("toc-column").getByRole("button").click();

    await expect.soft(page.getByRole("document")).toHaveAttribute("data-written", source);
  });
});

test.describe("記事をコピーしたときの表示", { tag: "@pages" }, (): void => {
  test.use({ viewport: devices["Pixel 10"].viewport });

  test("コピーしたことを見せて読み上げさせ、少しすると元に戻す", async ({
    page,
  }): Promise<void> => {
    const actions = findActions(page),
      done = actions.getByTestId("post-markdown-done");
    // 元に戻すまでの時間が、確かめているあいだに過ぎないよう、ページの時計を止めてから押す
    await page.clock.install({ time: "2026-01-01T00:00:00Z" });
    await openWith(page, recordCopy, post);
    await page.clock.pauseAt("2026-01-01T01:00:00Z");
    await actions.getByRole("button").click();

    await expect.soft(done).toHaveCSS("opacity", "1");
    await expect.soft(actions.getByRole("status")).toHaveText("コピーしました");

    await page.clock.fastForward("01:00");

    await expect.soft(done).toHaveCSS("opacity", "0");
    await expect.soft(actions.getByRole("status")).toBeEmpty();
  });

  test("ブラウザに拒否されたら、コピーしたことにしない", async ({ page }): Promise<void> => {
    await openWith(page, refuseCopy, post);
    const actions = findActions(page);
    await actions.getByRole("button").click();

    await expect.soft(page.getByRole("document")).toHaveAttribute("data-refused", "true");
    await expect.soft(actions.getByTestId("post-markdown-done")).toHaveCSS("opacity", "0");
  });
});

test.describe("目次を出さない、md 以上の画面", { tag: "@pages" }, (): void => {
  test.use({ viewport: devices["iPad Mini"].viewport });

  test("記事をコピーするボタンと、Markdown へのリンクを隠す", async ({ page }): Promise<void> => {
    await page.goto(post);

    await expect.soft(findActions(page)).toBeHidden();
  });
});

// 画面の幅によって隠れ、ページ全体の検査では調べられないため、見える状態で検査する。このテストをやめるときは、e2e/pages.spec.ts でこのボタンを検査から外すのもやめる
test.describe("記事をコピーするボタンのアクセシビリティ", { tag: "@pages" }, (): void => {
  // Tailwind の hover: は、スマートフォンをまねる設定では効かないため、どのプロジェクトでも、マウスで操作する画面にする
  // https://github.com/tailwindlabs/tailwindcss/blob/v4.3.5/packages/tailwindcss/src/variants.ts#L781
  test.use({ hasTouch: false, isMobile: false });

  for (const { testId, title, viewport } of places) {
    test(title, async ({ page }): Promise<void> => {
      await page.setViewportSize(viewport);
      await page.goto(post);
      const actions = findActions(page),
        inspect = async (
          colorScheme: "dark" | "light",
          role: "button" | "link",
        ): ReturnType<AxeBuilder["analyze"]> => {
          await page.emulateMedia({ colorScheme });
          await actions.getByRole(role).hover();
          return new AxeBuilder({ page })
            .include(`[data-testid=${testId}] [data-testid=post-markdown]`)
            .options({ rules: axeRules })
            .analyze();
        },
        passed = { incomplete: [], violations: [] };

      expect.soft(await inspect("light", "button"), "ボタン・ライト").toMatchObject(passed);
      expect.soft(await inspect("dark", "button"), "ボタン・ダーク").toMatchObject(passed);
      expect.soft(await inspect("light", "link"), "リンク・ライト").toMatchObject(passed);
      expect.soft(await inspect("dark", "link"), "リンク・ダーク").toMatchObject(passed);
    });
  }
});
