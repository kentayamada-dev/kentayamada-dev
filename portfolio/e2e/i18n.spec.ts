import { expect, test } from "@playwright/test";

// 移す先を追わずに、/ の応答そのものの Location と Vary を見るため
const noRedirects = 0,
  // Playwright が返す Cookie の expires で、ブラウザを閉じると消えるセッションの Cookie を表す値
  // https://github.com/microsoft/playwright/blob/v1.65.1/packages/playwright-core/src/server/webkit/wkBrowser.ts#L261
  sessionExpires = -1;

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

test.describe("言語の切り替え", { tag: "@i18n" }, (): void => {
  test("リンクで、もう一方の言語のページに移る", async ({ page }): Promise<void> => {
    await page.goto("/ja/");
    await page.getByRole("link", { name: "English" }).click();
    await expect.soft(page).toHaveURL("/en/");
    await expect.soft(page.getByRole("document")).toHaveAttribute("lang", "en");
  });
});

// ブラウザの言語と違う言語を選んだときに、選んだ言語が勝つことを見る
test.describe("ブラウザの言語が ja-JP で、English を選んだあと", { tag: "@i18n" }, (): void => {
  test.use({ locale: "ja-JP" });

  test("/ を開くと、選んだ /en/ に移る", async ({ page }): Promise<void> => {
    await page.goto("/ja/");
    await page.getByRole("link", { name: "English" }).click();
    await expect.soft(page).toHaveURL("/en/");

    await page.goto("/");
    await expect.soft(page).toHaveURL("/en/");
  });

  test("選んだ言語を、ブラウザを閉じても消えない Cookie に覚えさせる", async ({
    context,
    page,
  }): Promise<void> => {
    await page.goto("/ja/");
    await page.getByRole("link", { name: "English" }).click();
    await expect.soft(page).toHaveURL("/en/");

    const cookies = await context.cookies();
    expect
      .soft(cookies)
      .toStrictEqual([expect.objectContaining({ name: "__Host-locale", value: "en" })]);
    expect.soft(cookies.map(({ expires }): number => expires)).not.toContain(sessionExpires);
  });
});
