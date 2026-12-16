import { globSync } from "node:fs";
import { URL } from "node:url";

import { AxeBuilder } from "@axe-core/playwright";
import type { ViewportSize } from "@playwright/test";
import { devices, expect, test } from "@playwright/test";

interface BuiltPage {
  readonly path: string;
  readonly screenshot: readonly string[];
}

interface Target {
  readonly colorScheme: "dark" | "light";
  readonly path: string;
}

interface Inspection extends Target {
  readonly result: Awaited<ReturnType<AxeBuilder["analyze"]>>;
}

interface Report extends Target {
  readonly incomplete: Inspection["result"]["incomplete"];
  readonly violations: Inspection["result"]["violations"];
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

// 既定では動かない WCAG 2.2・AAA・試験中の規則も動かす。deprecated の規則は、axe-core の次の major で消えるため入れない。
// 依存の axe-core を上げたら、既定で動かない規則が増えていないか確かめる
// https://github.com/dequelabs/axe-core/blob/v4.14.1/doc/rule-descriptions.md?plain=1#L88-L163
const axeRules = {
    "color-contrast-enhanced": { enabled: true },
    "css-orientation-lock": { enabled: true },
    "focus-order-semantics": { enabled: true },
    "hidden-content": { enabled: true },
    "identical-links-same-purpose": { enabled: true },
    "meta-refresh-no-exceptions": { enabled: true },
    "p-as-heading": { enabled: true },
    "table-fake-caption": { enabled: true },
    "target-size": { enabled: true },
    "td-has-header": { enabled: true },
  },
  colorSchemes: readonly ("dark" | "light")[] = ["light", "dark"],
  // 字形の細部や下線の位置はブラウザごとに違い、文字の形だけで見た目の比較が失敗するため、撮るときは文字と下線を透明にする。
  // 文字の color を透明にすると、currentColor を使う枠線も消えるため、文字の塗りだけを消す
  hideText =
    "*, ::before, ::after { -webkit-text-fill-color: transparent !important; text-decoration-color: transparent !important; }",
  // サイトマップの <loc> の中身の URL。載る URL には、XML でエスケープする文字が入らない
  loc = /<loc>(?<url>[^<]+)<\/loc>/gv,
  // ページを足してもテストを書き忘れないよう、ビルドしたすべてのページを検査する。
  // テストを集めるのは webServer を起動する前なので、dist はテストより前にビルドしておく。test:e2e のスクリプトを変えるときは、この順を保つ
  // https://github.com/microsoft/playwright/blob/v1.65.1/packages/playwright/src/runner/testRunner.ts#L444-L450
  // アダプターを使うと、ビルド時に作るページは dist/client/ に出る。場所を変えるときは、lighthouserc.yaml の staticDistDir も合わせる
  // https://github.com/withastro/astro/blob/astro%407.4.13/packages/astro/src/types/public/config.ts#L1347-L1370
  pages: readonly BuiltPage[] = globSync("**/*.html", { cwd: "dist/client" }).map(
    (file): BuiltPage => ({
      path: `/${file}`.replace(/\/index\.html$/v, "/"),
      screenshot: file.replace(/\.html$/v, ".png").split("/"),
    }),
  ),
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
  readLocs = (xml: string): string[] =>
    [...xml.matchAll(loc)].map(({ groups: { url = "" } = {} }): string => url),
  targets: readonly Target[] = pages.flatMap(({ path }): Target[] =>
    colorSchemes.map((colorScheme): Target => ({ colorScheme, path })),
  ),
  // ブラウザどうしを比べるため、どのプロジェクトでも同じ大きさの画面にして撮る。大きさは、デスクトップとスマートフォンの 2 とおり
  viewports: readonly (readonly [string, ViewportSize])[] = [
    ["desktop", devices["Desktop Chrome"].viewport],
    ["mobile", devices["Pixel 10"].viewport],
  ],
  views: readonly View[] = pages.flatMap(({ path, screenshot }): View[] =>
    colorSchemes.flatMap((colorScheme): View[] =>
      viewports.map(([size, viewport]): View => ({
        colorScheme,
        path,
        screenshot,
        size,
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
          return tab
            .getByRole("link", { includeHidden: true })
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

// / はリクエストごとに描き、ビルドで HTML を作らないため、pages に入らない。サイトマップに / が載れば、ここで落ちる
test.describe("サイトマップ", { tag: "@pages" }, (): void => {
  test("robots.txt が指すサイトマップに、ビルドしたページがすべて載り、/ は載らない", async ({
    request,
  }): Promise<void> => {
    const built = pages.map(({ path }): string => new URL(path, "https://kentayamada.dev").href),
      index = await request.get("/sitemap-index.xml"),
      robots = await request.get("/robots.txt"),
      sitemaps = readLocs(await index.text()),
      urls = await Promise.all(
        sitemaps.map(async (sitemap): Promise<string[]> => {
          // 載る URL は本番のドメインつきなので、テストのサーバーからはパスで取る
          const response = await request.get(new URL(sitemap).pathname);
          return readLocs(await response.text());
        }),
      );
    expect
      .soft(await robots.text())
      // 1 つの文字列に書くと、lychee が URL の直後の \n を URL に含めて切り出し、リンク切れと報告するため、行で分ける
      .toBe(
        [
          "User-agent: *",
          "Allow: /",
          "Sitemap: https://kentayamada.dev/sitemap-index.xml",
          "",
        ].join("\n"),
      );
    expect.soft(sitemaps).toStrictEqual(["https://kentayamada.dev/sitemap-0.xml"]);
    expect.soft(new Set(urls.flat())).toStrictEqual(new Set(built));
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

test.describe("アクセシビリティ", { tag: "@pages" }, (): void => {
  test("どのページもどの配色でも、違反がない", async ({ context }): Promise<void> => {
    const inspections = await Promise.all(
        targets.map(async ({ colorScheme, path }): Promise<Inspection> => {
          const tab = await context.newPage();
          await tab.emulateMedia({ colorScheme });
          await tab.goto(path);
          return {
            colorScheme,
            path,
            result: await new AxeBuilder({ page: tab }).options({ rules: axeRules }).analyze(),
          };
        }),
      ),
      // 要確認（incomplete）も違反と同じく失敗にする。違反を出さずに要確認だけを出す規則や、失敗を要確認に回す規則があり、規則の実行時のエラーも要確認に入るため
      // https://github.com/dequelabs/axe-core/blob/v4.14.1/doc/API.md?plain=1#L671 https://github.com/dequelabs/axe-core/blob/v4.14.1/lib/core/base/rule.js#L272-L280
      // https://github.com/dequelabs/axe-core/blob/v4.14.1/lib/checks/visibility/hidden-content-evaluate.js#L12-L31 https://github.com/dequelabs/axe-core/blob/v4.14.1/lib/core/base/audit.js#L667-L681
      reports = inspections.map(({ colorScheme, path, result }): Report => ({
        colorScheme,
        incomplete: result.incomplete,
        path,
        violations: result.violations,
      }));
    expect.soft(reports).toStrictEqual(
      targets.map(({ colorScheme, path }): Report => ({
        colorScheme,
        incomplete: [],
        path,
        violations: [],
      })),
    );
  });
});

// 基準の画像を Chromium で先に撮ってから比べるため、見た目の比較だけを分けて動かせるよう、タグを付ける。
// 変えるときは、package.json の test:e2e と test:visual の --grep も合わせる
test.describe("ページの見た目", { tag: "@visual" }, (): void => {
  // 撮る画面の数はビルドしたページの数で変わり、比べる expect は画面ごとの処理のなかにあるので、テストの最後の文を expect にできないため
  // https://github.com/mskelton/eslint-plugin-playwright/blob/v2.12.2/src/rules/prefer-ending-with-an-expect.ts#L39-L63
  // oxlint-disable-next-line playwright/prefer-ending-with-an-expect
  test("どのブラウザでも同じ", async ({ context }): Promise<void> => {
    await Promise.all(
      views.map(async ({ colorScheme, path, screenshot, size, viewport }): Promise<void> => {
        const tab = await context.newPage();
        await tab.setViewportSize(viewport);
        await tab.emulateMedia({ colorScheme });
        await tab.goto(path);
        await tab.addStyleTag({ content: hideText });
        await expect.soft(tab).toHaveScreenshot([size, colorScheme, ...screenshot], {
          fullPage: true,
        });
      }),
    );
  });
});
