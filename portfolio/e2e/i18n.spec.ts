import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

interface Alternate {
  readonly href: string;
  readonly hreflang: string;
}

interface PageAlternates {
  readonly alternates: readonly Alternate[];
  readonly path: string;
}

interface Summary {
  readonly descriptions: readonly string[];
  readonly title: string;
}

interface PageSummary {
  readonly path: string;
  readonly summary: Summary;
}

// 移す先を追わずに、/ の応答そのものの Location と Vary を見るため
const noRedirects = 0,
  // ページが <head> で指す言語ごとのページを、<link> の並びに左右されないよう、hreflang の順に返す。<link> は Playwright の link の role を持たないため、ページのなかで読む。
  // ページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
  readAlternates = (): Alternate[] => {
    const { document: doc } = globalThis;
    return [...doc.querySelectorAll<HTMLLinkElement>("link[rel=alternate][hreflang]")]
      .map(({ href, hreflang }): Alternate => ({ href, hreflang }))
      .toSorted((left, right): number => left.hreflang.localeCompare(right.hreflang));
  },
  // 検索結果に出る title と description を返す。<meta> は Playwright の role を持たず、セレクターのロケーターは lint で止まるため、ページのなかで読む。
  // ページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
  readSummary = (): Summary => {
    const { document: doc } = globalThis;
    return {
      descriptions: [...doc.querySelectorAll<HTMLMetaElement>("meta[name=description]")].map(
        ({ content }): string => content,
      ),
      title: doc.title,
    };
  },
  // Playwright が返す Cookie の expires で、ブラウザを閉じると消えるセッションの Cookie を表す値
  // https://github.com/microsoft/playwright/blob/v1.65.1/packages/playwright-core/src/server/webkit/wkBrowser.ts#L261
  sessionExpires = -1,
  summaryOf = (path: string, title: string, description: string): PageSummary => ({
    path,
    summary: { descriptions: [description], title },
  }),
  switchToEnglish = async (
    page: Readonly<Pick<Page, "getByRole" | "goto">>,
    path: string,
  ): Promise<void> => {
    await page.goto(path);
    await page.getByRole("button", { name: "言語" }).click();
    await page.getByRole("menuitemradio", { name: "English" }).click();
  };

// ブラウザの言語は地域つきのタグだけでも、言語の部分で合わせて振り分ける
test.describe("ブラウザの言語が ja-JP", { tag: "@i18n" }, (): void => {
  test.use({ locale: "ja-JP" });

  test("/ を開くと /ja/ に移る", async ({ page }): Promise<void> => {
    await page.goto("/");

    await expect.soft(page).toHaveURL("/ja/");
  });
});

test.describe("ブラウザの言語が en-US", { tag: "@i18n" }, (): void => {
  test.use({ locale: "en-US" });

  test("/ を開くと /en/ に移る", async ({ page }): Promise<void> => {
    await page.goto("/");

    await expect.soft(page).toHaveURL("/en/");
  });
});

test.describe("ブラウザの言語が fr-FR", { tag: "@i18n" }, (): void => {
  test.use({ locale: "fr-FR" });

  test("/ を開くと既定の /ja/ に移る", async ({ page }): Promise<void> => {
    await page.goto("/");

    await expect.soft(page).toHaveURL("/ja/");
  });
});

// 優先度（q）の高い順に選び、q=0 の言語と、合う言語のない * は選ばない
test.describe("リクエストの Accept-Language", { tag: "@i18n" }, (): void => {
  test("ja;q=0.5, en;q=0.8 なら /en/ へ移す", async ({ request }): Promise<void> => {
    const response = await request.get("/", {
      headers: { "Accept-Language": "ja;q=0.5, en;q=0.8" },
      maxRedirects: noRedirects,
    });

    expect.soft(response.headers()).toMatchObject({
      location: "/en/",
      vary: "Accept-Language, Cookie",
    });
  });

  test("en;q=0 なら /ja/ へ移す", async ({ request }): Promise<void> => {
    const response = await request.get("/", {
      headers: { "Accept-Language": "en;q=0" },
      maxRedirects: noRedirects,
    });

    expect.soft(response.headers()).toMatchObject({
      location: "/ja/",
      vary: "Accept-Language, Cookie",
    });
  });

  test("* なら /ja/ へ移す", async ({ request }): Promise<void> => {
    const response = await request.get("/", {
      headers: { "Accept-Language": "*" },
      maxRedirects: noRedirects,
    });

    expect.soft(response.headers()).toMatchObject({
      location: "/ja/",
      vary: "Accept-Language, Cookie",
    });
  });
});

// 選んだ言語の Cookie は Accept-Language より優先し、locales にない言語の値は使わない
test.describe("リクエストの Cookie", { tag: "@i18n" }, (): void => {
  test("__Host-locale=ja なら、Accept-Language が en でも /ja/ へ移す", async ({
    request,
  }): Promise<void> => {
    const response = await request.get("/", {
      headers: { "Accept-Language": "en", Cookie: "__Host-locale=ja" },
      maxRedirects: noRedirects,
    });

    expect.soft(response.headers()).toMatchObject({
      location: "/ja/",
      vary: "Accept-Language, Cookie",
    });
  });

  test("__Host-locale=fr は使わず、Accept-Language の en で /en/ へ移す", async ({
    request,
  }): Promise<void> => {
    const response = await request.get("/", {
      headers: { "Accept-Language": "en", Cookie: "__Host-locale=fr" },
      maxRedirects: noRedirects,
    });

    expect.soft(response.headers()).toMatchObject({
      location: "/en/",
      vary: "Accept-Language, Cookie",
    });
  });
});

// 相対の URL は Google も Lighthouse も受け付けないため、本番のドメインつきの URL を指すことを見る
// https://developers.google.com/search/docs/specialty/international/localized-versions https://github.com/GoogleChrome/lighthouse/blob/v13.6.0/core/audits/seo/hreflang.js#L96-L98
test.describe("言語ごとのページの hreflang", { tag: "@i18n" }, (): void => {
  test("どのページも、すべての言語の同じページを指し、トップページは x-default も指す", async ({
    context,
  }): Promise<void> => {
    const blogs = [
        { href: "https://kentayamada.dev/en/blog/", hreflang: "en" },
        { href: "https://kentayamada.dev/ja/blog/", hreflang: "ja" },
      ],
      homes = [
        { href: "https://kentayamada.dev/en/", hreflang: "en" },
        { href: "https://kentayamada.dev/ja/", hreflang: "ja" },
        { href: "https://kentayamada.dev/", hreflang: "x-default" },
      ],
      paths = ["/ja/", "/en/", "/ja/blog/", "/en/blog/", "/ja/projects/", "/en/projects/"],
      projects = [
        { href: "https://kentayamada.dev/en/projects/", hreflang: "en" },
        { href: "https://kentayamada.dev/ja/projects/", hreflang: "ja" },
      ],
      reports = await Promise.all(
        paths.map(async (path): Promise<PageAlternates> => {
          const tab = await context.newPage();
          await tab.goto(path);
          return { alternates: await tab.evaluate(readAlternates), path };
        }),
      );

    expect.soft(reports).toStrictEqual([
      { alternates: homes, path: "/ja/" },
      { alternates: homes, path: "/en/" },
      { alternates: blogs, path: "/ja/blog/" },
      { alternates: blogs, path: "/en/blog/" },
      { alternates: projects, path: "/ja/projects/" },
      { alternates: projects, path: "/en/projects/" },
    ]);
  });
});

test.describe("言語ごとのページの title と description", { tag: "@i18n" }, (): void => {
  test("どの言語のページも、その言語の文を書く", async ({ context }): Promise<void> => {
    const paths = ["/ja/", "/en/", "/ja/blog/", "/en/blog/", "/ja/projects/", "/en/projects/"],
      reports = await Promise.all(
        paths.map(async (path): Promise<PageSummary> => {
          const tab = await context.newPage();
          await tab.goto(path);
          return { path, summary: await tab.evaluate(readSummary) };
        }),
      );

    expect
      .soft(reports)
      .toStrictEqual([
        summaryOf(
          "/ja/",
          "山田健太 | ソフトウェアエンジニア",
          "東京で AI を使ったデータ分析のサービスを作る、ソフトウェアエンジニア山田健太のポートフォリオ。トロント大学でコンピュータサイエンスを専攻し、北米の不動産テック企業で React・Next.js・TypeScript を使ったアプリを開発。",
        ),
        summaryOf(
          "/en/",
          "Kenta Yamada | Software Engineer",
          "Portfolio of Kenta Yamada, a software engineer in Tokyo building an AI data analysis service. Studied computer science at the University of Toronto and built apps with React, Next.js, and TypeScript at a North American proptech company.",
        ),
        summaryOf("/ja/blog/", "ブログ | 山田健太", "ソフトウェアエンジニア山田健太のブログ。"),
        summaryOf("/en/blog/", "Blog | Kenta Yamada", "Blog of Kenta Yamada, a software engineer."),
        summaryOf(
          "/ja/projects/",
          "プロジェクト | 山田健太",
          "ソフトウェアエンジニア山田健太が個人で開発し、GitHub で公開しているプロジェクトの一覧。各プロジェクトのソースコードは、GitHub のリポジトリで見られます。",
        ),
        summaryOf(
          "/en/projects/",
          "Projects | Kenta Yamada",
          "Personal projects that software engineer Kenta Yamada builds and publishes on GitHub. The source code for each project is available in its GitHub repository.",
        ),
      ]);
  });
});

test.describe("言語の切り替え", { tag: "@i18n" }, (): void => {
  test("メニューで、もう一方の言語のページに移る", async ({ page }): Promise<void> => {
    await switchToEnglish(page, "/ja/");

    await expect.soft(page).toHaveURL("/en/");
    await expect.soft(page.getByRole("document")).toHaveAttribute("lang", "en");
  });

  test("ブログのページでは、もう一方の言語のブログに移る", async ({ page }): Promise<void> => {
    await switchToEnglish(page, "/ja/blog/");

    await expect.soft(page).toHaveURL("/en/blog/");
  });
});

// ブラウザの言語と違う言語を選んだときに、選んだ言語が勝つことを見る
test.describe("ブラウザの言語が ja-JP で、English を選んだあと", { tag: "@i18n" }, (): void => {
  test.use({ locale: "ja-JP" });

  test("/ を開くと、選んだ /en/ に移る", async ({ page }): Promise<void> => {
    await switchToEnglish(page, "/ja/");

    await expect.soft(page).toHaveURL("/en/");

    await page.goto("/");

    await expect.soft(page).toHaveURL("/en/");
  });

  test("選んだ言語を、ブラウザを閉じても消えない Cookie に覚えさせる", async ({
    context,
    page,
  }): Promise<void> => {
    await switchToEnglish(page, "/ja/");

    await expect.soft(page).toHaveURL("/en/");

    const cookies = await context.cookies();

    expect
      .soft(cookies)
      .toStrictEqual([expect.objectContaining({ name: "__Host-locale", value: "en" })]);
    expect.soft(cookies.map(({ expires }): number => expires)).not.toContain(sessionExpires);
  });
});
