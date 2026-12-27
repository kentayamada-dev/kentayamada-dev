import { AxeBuilder } from "@axe-core/playwright";
import { devices, expect, test } from "@playwright/test";

import { axeRules } from "./axe-rules.ts";

// ページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
// ドロワーで動いているアニメーションの状態を返す。終わったアニメーションは含まれないため、動きが終わると空になる
const readDrawerAnimations = (): string[] => {
  const { document: doc } = globalThis,
    drawer = doc.querySelector("#profile") ?? doc.documentElement;
  return drawer.getAnimations().map(({ playState }): string => playState);
};

// ドロワーは画面が md より狭いときだけ使うため、このファイルのテストは、どのプロジェクトでも狭い画面で動かす
test.describe("プロフィールのドロワー", { tag: "@pages" }, (): void => {
  test.use({ viewport: devices["Pixel 10"].viewport });

  test("閉じているあいだは名前を画面の外に置き、開くと画面に入れる", async ({
    page,
  }): Promise<void> => {
    const name = page.getByRole("heading", { name: "山田健太" });
    await page.goto("/ja/");

    await expect.soft(name).not.toBeInViewport();

    await page.getByRole("button", { name: "プロフィール" }).click();

    await expect.soft(name).toBeInViewport();
  });

  test("開いたまま画面を md 以上に広げると閉じる", async ({ page }): Promise<void> => {
    const close = page.getByRole("button", { name: "閉じる" });
    await page.goto("/ja/");
    await page.getByRole("button", { name: "プロフィール" }).click();

    await expect.soft(close).toBeVisible();

    await page.setViewportSize(devices["Desktop Chrome"].viewport);

    await expect.soft(close).toBeHidden();
  });

  test("開くと閉じるボタンの行にドメインを出し、広い画面のサイドバーには出さない", async ({
    page,
  }): Promise<void> => {
    const domain = page.getByTestId("drawer-bar").getByRole("link", { name: "kentayamada.dev" });
    await page.goto("/ja/");
    await page.getByRole("button", { name: "プロフィール" }).click();

    await expect.soft(domain).toBeVisible();

    await page.setViewportSize(devices["Desktop Chrome"].viewport);

    await expect.soft(domain).toBeHidden();
  });
});

test.describe("資格のバッジと下端のリンク", { tag: "@pages" }, (): void => {
  test.use({ viewport: devices["Pixel 10"].viewport });

  // 閉じたドロワーは画面の外に残るため、どれも隠さないと、キーボードで画面の外のリンクに移ってしまう
  test("ドロワーを閉じているあいだは隠し、開くと見せる", async ({ page }): Promise<void> => {
    const badge = page.getByRole("link", { name: "Claude Certified Architect - Professional" }),
      feed = page.getByRole("link", { exact: true, name: "RSS" }),
      github = page.getByRole("link", { exact: true, name: "GitHub" });
    await page.goto("/ja/");

    await expect.soft(badge).toBeHidden();
    await expect.soft(feed).toBeHidden();
    await expect.soft(github).toBeHidden();

    await page.getByRole("button", { name: "プロフィール" }).click();

    await expect.soft(badge).toBeVisible();
    await expect.soft(feed).toBeVisible();
    await expect.soft(github).toBeVisible();
  });
});

// 開くボタンは広い画面で、ドメインと閉じるボタンの行とブログとプロジェクトへのリンクと資格の欄と RSS フィードと GitHub へのリンクは閉じているあいだ隠れていて、ページ全体の検査では調べられないため、それぞれが見える状態で検査する。
// 開いたドロワーは開くボタンに重なるため、開くボタンは閉じているあいだに検査する。このテストをやめるときは、e2e/pages.spec.ts でボタンと行と資格の欄とリンクを検査から外すのもやめる
test.describe("ドロワーで隠す要素のアクセシビリティ", { tag: "@pages" }, (): void => {
  test.use({ viewport: devices["Pixel 10"].viewport });

  test("開くボタンと、開くと出る行と資格の欄とリンクは、ライトとダークの配色で、違反がない", async ({
    page,
  }): Promise<void> => {
    const drawerOnly =
        "[data-testid=drawer-bar], [data-testid=drawer-nav], [data-testid=drawer-certifications], [data-testid=drawer-links]",
      inspect = async (
        selector: string,
        colorScheme: "dark" | "light",
      ): ReturnType<AxeBuilder["analyze"]> => {
        await page.emulateMedia({ colorScheme });
        return new AxeBuilder({ page }).include(selector).options({ rules: axeRules }).analyze();
      },
      opener = "[popovertarget=profile]:not([popovertargetaction])";
    await page.goto("/ja/");

    expect
      .soft(await inspect(opener, "light"), "開く・ライト")
      .toMatchObject({ incomplete: [], violations: [] });
    expect
      .soft(await inspect(opener, "dark"), "開く・ダーク")
      .toMatchObject({ incomplete: [], violations: [] });

    await page.getByRole("button", { name: "プロフィール" }).click();

    // 滑って出てくる途中で検査すると、axe が動いているドロワーの重なりを読み違え、背景色を決められないと報告するため、動きが終わるのを待つ
    await expect
      .poll(async (): Promise<string[]> => {
        const states = await page.evaluate(readDrawerAnimations);
        return states;
      })
      .toStrictEqual([]);

    expect
      .soft(await inspect(drawerOnly, "light"), "行と資格の欄とリンク・ライト")
      .toMatchObject({ incomplete: [], violations: [] });
    expect
      .soft(await inspect(drawerOnly, "dark"), "行と資格の欄とリンク・ダーク")
      .toMatchObject({ incomplete: [], violations: [] });
  });
});
