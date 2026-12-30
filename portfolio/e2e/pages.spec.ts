import { URL } from "node:url";

import { AxeBuilder } from "@axe-core/playwright";
import type { ViewportSize } from "@playwright/test";
import { devices, expect, test } from "@playwright/test";

import { axeRules } from "./axe-rules.ts";
import type { BuiltPage } from "./built-pages.ts";
import { pages } from "./built-pages.ts";

interface Target {
  readonly colorScheme: "dark" | "light";
  readonly path: string;
  readonly title: string;
}

interface View extends Target {
  readonly screenshot: readonly string[];
  readonly size: string;
  readonly viewport: ViewportSize;
}

interface Icon {
  readonly decoded: boolean;
  readonly path: string;
  readonly rel: string;
  readonly square: boolean;
}

interface PageIcons {
  readonly icons: readonly Icon[];
  readonly path: string;
}

type Link = readonly [href: string | null, base: string];

const colorSchemes: readonly ("dark" | "light")[] = ["light", "dark"],
  // 配色ごとに、テーマのボタンが隠すアイコンを返す。src/components/theme/menu.astro でアイコンの出し分けを変えるときは、ここも合わせる
  hiddenIcon = (colorScheme: Target["colorScheme"]): string => {
    if (colorScheme === "dark") {
      return "[data-testid=theme-light-icon]";
    }
    return "[data-testid=theme-dark-icon]";
  },
  // 記事の見出しのリンクのアイコンと、Markdown をコピーするボタンの右に並ぶ要素は、文字の幅で位置が変わり、塗りつぶす場所がブラウザごとにずれるため、消して撮る
  hideShifted =
    "[data-testid=heading-link-icon], [data-testid=post-markdown] > :not(button) { display: none !important; }",
  // 字形の細部や下線の位置はブラウザごとに違い、文字の形だけで見た目の比較が失敗するため、撮るときは文字と下線を透明にする。
  // 文字の color を透明にすると、currentColor を使う枠線も消えるため、文字の塗りだけを消す
  hideText =
    "*, ::before, ::after { -webkit-text-fill-color: transparent !important; text-decoration-color: transparent !important; }",
  // ページが指す favicon と apple-touch-icon を、このブラウザで画像として読めるかと合わせて返す。<link> の並びに左右されないよう、rel の順に並べる。
  // ページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
  readIcons = async (): Promise<Icon[]> => {
    const { URL: Address, document: doc } = globalThis,
      elements = doc.querySelectorAll<HTMLLinkElement>(
        "link[rel~=icon], link[rel~=apple-touch-icon]",
      ),
      icons = await Promise.all(
        [...elements].map(async ({ href, rel }): Promise<Icon> => {
          // 読めない画像では decode() が拒否されるため、拒否も結果として受け取る
          const image = Object.assign(doc.createElement("img"), { src: href }),
            [decoding] = await Promise.allSettled([image.decode()]);
          return {
            decoded: decoding.status === "fulfilled",
            path: new Address(href).pathname,
            rel,
            square: image.naturalWidth === image.naturalHeight,
          };
        }),
      );
    return icons.toSorted((left, right): number => left.rel.localeCompare(right.rel));
  },
  targets: readonly Target[] = pages.flatMap(({ path }): Target[] =>
    colorSchemes.map((colorScheme): Target => ({
      colorScheme,
      path,
      title: `${colorScheme} ${path}`,
    })),
  ),
  // 文字の幅もブラウザごとにわずかに違い、カードの説明やページの紹介文では行数が変わって比較が失敗するため、撮るときは折り返さず、はみ出した分を切る。
  // 折り返さない説明の幅までカードが広がらないよう、clip ではなく hidden にする
  unwrapLists =
    "[data-testid=card], [data-testid=intro] { overflow: hidden !important; white-space: nowrap !important; }",
  // 文字の幅はブラウザごとにわずかに違い、記事の長い段落では行数が変わって比較が失敗するため、撮るときは記事の見出しと本文と目次を折り返さず、はみ出した分を切る。
  // 記事の本文のクラス（src/styles/prose.ts の prose）を変えるときは、ここも合わせる
  unwrapProse =
    ".prose, [data-testid=post-header], [data-testid=toc] { overflow: clip !important; white-space: nowrap !important; }",
  // ブラウザどうしを比べるため、どのプロジェクトでも同じ大きさの画面にして撮る。レイアウトが変わる md と xl で分けた幅の範囲から、1 つずつ選ぶ
  viewports: readonly (readonly [string, ViewportSize])[] = [
    ["desktop", devices["Desktop Chrome"].viewport],
    ["tablet", devices["iPad Mini landscape"].viewport],
    ["mobile", devices["Pixel 10"].viewport],
  ],
  views: readonly View[] = pages.flatMap(({ path, screenshot }: BuiltPage): View[] =>
    viewports.flatMap(([size, viewport]): View[] =>
      colorSchemes.map((colorScheme): View => ({
        colorScheme,
        path,
        screenshot,
        size,
        title: `${size} ${colorScheme} ${path}`,
        viewport,
      })),
    ),
  );

// リンク先は配色で変わらないため、配色ごとには分けない
test.describe("サイト内のリンク", { tag: "@pages" }, (): void => {
  test("どのページからも切れていない", async ({ context, request }): Promise<void> => {
    const broken: string[] = [],
      links = await Promise.all(
        pages.map(async ({ path }): Promise<Link[]> => {
          const tab = await context.newPage();
          await tab.goto(path);
          // メニューの項目にしたリンクは、役割が link ではなく menuitemradio になるため、それも集める。リンクでない項目は、開いたページ自身を指す
          return tab
            .getByRole("link", { includeHidden: true })
            .or(tab.getByRole("menuitemradio", { includeHidden: true }))
            .evaluateAll((elements): Link[] =>
              elements.map((element): Link => [element.getAttribute("href"), element.baseURI]),
            );
        }),
      ),
      // ページのなかの位置だけが違うリンクは、同じページとして 1 回だけ確かめる
      urls = new Set(
        links
          .flat()
          .map(([href, base]): readonly [URL, string] => [
            new URL(href ?? "", base),
            new URL(base).origin,
          ])
          .filter(([url, origin]): boolean => url.origin === origin)
          .map(([url]): string => `${url.origin}${url.pathname}${url.search}`),
      );
    await Promise.all(
      [...urls].map(async (url): Promise<void> => {
        const response = await request.get(url);
        if (!response.ok()) {
          broken.push(`${String(response.status())} ${url}`);
        }
      }),
    );

    expect.soft(broken).toStrictEqual([]);
  });
});

// ヘッドレスの Chromium と WebKit は favicon を読み込まず、<link> は Playwright の link の role も持たないため、ページを開くだけでは指す先の誤りに気づけない。
// そこで、指す先と、そのブラウザで画像として読めるかを、ページのなかで確かめる
// https://github.com/microsoft/playwright/blob/v1.65.1/tests/library/favicon.spec.ts#L21 https://github.com/microsoft/playwright/blob/v1.65.1/packages/injected/src/roleUtils.ts#L90-L94
test.describe("favicon と apple-touch-icon", { tag: "@pages" }, (): void => {
  test("どのページも、このブラウザで読める正方形の画像を指す", async ({
    context,
  }): Promise<void> => {
    const found = await Promise.all(
      pages.map(async ({ path }): Promise<PageIcons> => {
        const tab = await context.newPage();
        await tab.goto(path);
        return { icons: await tab.evaluate(readIcons), path };
      }),
    );

    expect.soft(found).toStrictEqual(
      pages.map(({ path }): PageIcons => ({
        icons: [
          { decoded: true, path: "/apple-touch-icon.png", rel: "apple-touch-icon", square: true },
          { decoded: true, path: "/favicon.ico", rel: "icon", square: true },
        ],
        path,
      })),
    );
  });
});

test.describe("ページの表示", { tag: "@pages" }, (): void => {
  test("どの配色でも、エラーを出さずに表示できる", async ({ context }): Promise<void> => {
    const errors = await Promise.all(
      targets.map(async ({ colorScheme, path }): Promise<string[]> => {
        const found: string[] = [],
          tab = await context.newPage();
        tab.on("pageerror", (error): void => {
          found.push(error.message);
        });
        tab.on("console", (message): void => {
          // ConsoleMessage の type() は Promise を返さないが、この規則は Locator の type() と名前だけで見分けずに報告するため
          // https://github.com/mskelton/eslint-plugin-playwright/blob/v2.12.2/src/rules/missing-playwright-await.ts#L130 https://github.com/mskelton/eslint-plugin-playwright/blob/v2.12.2/src/rules/missing-playwright-await.ts#L390-L404
          // oxlint-disable-next-line playwright/missing-playwright-await
          if (message.type() === "error") {
            found.push(message.text());
          }
        });
        tab.on("response", (response): void => {
          if (!response.ok()) {
            found.push(`${String(response.status())} ${response.url()}`);
          }
        });
        tab.on("requestfailed", (request): void => {
          found.push(`読み込めない: ${request.url()}`);
        });
        await tab.emulateMedia({ colorScheme });
        await tab.goto(path);
        return found.map((error): string => `${path}（${colorScheme}）: ${error}`);
      }),
    );

    expect.soft(errors.flat()).toStrictEqual([]);
  });
});

test.describe("どの配色でも、アクセシビリティの違反がない", { tag: "@pages" }, (): void => {
  // 全ページのタブを 1 つのブラウザで同時に開くと、ページが増えるほど遅くなり、Firefox が制限時間に間に合わなくなるため、ページと配色ごとにテストを分ける
  // https://github.com/microsoft/playwright/blob/v1.65.2/docs/src/test-timeouts-js.md?plain=1#L11
  for (const { colorScheme, path, title } of targets) {
    test(title, async ({ page }): Promise<void> => {
      await page.emulateMedia({ colorScheme });
      await page.goto(path);
      // 試験中の hidden-content は、ほかの規則が調べない隠れた要素を要確認に出すため、わざと隠す要素は、表示した状態を別に検査したうえで外す。
      // 閉じたメニューは e2e/menus.spec.ts で開いて、ドロワーを開くボタンと、ドメインと閉じるボタンの行と、ブログ・記事・プロジェクトへのリンクと、資格の欄と、RSS フィードと GitHub へのリンクは e2e/drawer.spec.ts で、狭い画面で隠れる目次は e2e/blog.spec.ts で、画面の幅によって隠れる、記事をコピーするボタンの行は e2e/post-markdown.spec.ts で見える状態にして検査し、アイコンはもう一方の配色で検査される。
      // 隠す要素を足すときも、表示した状態を検査してから外す
      // https://github.com/dequelabs/axe-core/blob/v4.14.1/lib/core/base/rule.js#L48-L49
      const { incomplete, violations } = await new AxeBuilder({ page })
        .exclude("[role=menu]")
        .exclude("[popovertarget=profile]")
        .exclude("[data-testid=drawer-bar]")
        .exclude("[data-testid=drawer-nav]")
        .exclude("[data-testid=drawer-certifications]")
        .exclude("[data-testid=drawer-links]")
        .exclude("[data-testid=toc-column]")
        .exclude("[data-testid=post-markdown]")
        .exclude(hiddenIcon(colorScheme))
        .options({ rules: axeRules })
        .analyze();

      // 要確認（incomplete）も違反と同じく失敗にする。違反を出さずに要確認だけを出す規則や、失敗を要確認に回す規則があり、規則の実行時のエラーも要確認に入るため
      // https://github.com/dequelabs/axe-core/blob/v4.14.1/doc/API.md?plain=1#L671 https://github.com/dequelabs/axe-core/blob/v4.14.1/lib/core/base/rule.js#L272-L280
      // https://github.com/dequelabs/axe-core/blob/v4.14.1/lib/checks/visibility/hidden-content-evaluate.js#L12-L31 https://github.com/dequelabs/axe-core/blob/v4.14.1/lib/core/base/audit.js#L667-L681
      expect.soft({ incomplete, violations }).toStrictEqual({ incomplete: [], violations: [] });
    });
  }
});

// 基準の画像を Chromium で先に撮ってから比べるため、見た目の比較だけを分けて動かせるよう、タグを付ける。
// 変えるときは、package.json の test:e2e と test:visual の --grep も合わせる
test.describe("ページの見た目が、どのブラウザでも同じ", { tag: "@visual" }, (): void => {
  // 全ページのタブを 1 つのブラウザで同時に開くと、ページが増えるほど遅くなり、Firefox が制限時間に間に合わなくなるため、画面ごとにテストを分ける
  // https://github.com/microsoft/playwright/blob/v1.65.2/docs/src/test-timeouts-js.md?plain=1#L11
  for (const { colorScheme, path, screenshot, size, title, viewport } of views) {
    test(title, async ({ page }): Promise<void> => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme });
      await page.goto(path);
      await page.addStyleTag({
        content: `${hideText} ${hideShifted} ${unwrapLists} ${unwrapProse}`,
      });

      // 同じ画像でも、WebKit では Chromium と画素が数ピクセル違い、見た目の比較が失敗するため、画像は塗りつぶして位置と大きさだけを比べる。
      // SVG は aria-hidden を付けても役割が img のままなので、隠した要素も含めて塗りつぶす。alt が空の画像は役割が img ではなく presentation になるため、それも塗りつぶす
      // https://github.com/microsoft/playwright/blob/v1.65.2/packages/injected/src/roleUtils.ts#L123 https://github.com/microsoft/playwright/blob/v1.65.2/packages/injected/src/roleUtils.ts#L166
      // https://github.com/microsoft/playwright/blob/v1.65.2/packages/injected/src/roleSelectorEngine.ts#L160-L164
      await expect.soft(page).toHaveScreenshot([size, colorScheme, ...screenshot], {
        fullPage: true,
        mask: [page.getByRole("img", { includeHidden: true }), page.getByRole("presentation")],
      });
    });
  }
});
