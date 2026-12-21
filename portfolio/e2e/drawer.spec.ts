import { AxeBuilder } from "@axe-core/playwright";
import { devices, expect, test } from "@playwright/test";

import { axeRules } from "./axe-rules.ts";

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

// 開くボタンは広い画面で、ドメインと閉じるボタンの行は閉じているあいだ隠れていて、ページ全体の検査では調べられないため、それぞれが見える状態で検査する。
// 開いたドロワーは開くボタンに重なるため、開くボタンは閉じているあいだに検査する。このテストをやめるときは、e2e/pages.spec.ts でボタンと行を検査から外すのもやめる
test.describe("ドロワーで隠す要素のアクセシビリティ", { tag: "@pages" }, (): void => {
  test.use({ viewport: devices["Pixel 10"].viewport });

  test("開くボタンと、ドメインと閉じるボタンの行は、ライトとダークの配色で、違反がない", async ({
    page,
  }): Promise<void> => {
    const bar = "[data-testid=drawer-bar]",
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

    expect
      .soft(await inspect(bar, "light"), "行・ライト")
      .toMatchObject({ incomplete: [], violations: [] });
    expect
      .soft(await inspect(bar, "dark"), "行・ダーク")
      .toMatchObject({ incomplete: [], violations: [] });
  });
});
