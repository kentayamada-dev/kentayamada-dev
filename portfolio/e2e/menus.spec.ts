import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { axeRules } from "./axe-rules.ts";

// 閉じたメニューは隠れていて、ページ全体の検査では調べられないため、開いてから検査する。このテストをやめるときは、e2e/pages.spec.ts でメニューを検査から外すのもやめる
test.describe("開いたメニューのアクセシビリティ", { tag: "@pages" }, (): void => {
  test("どのメニューも、ライトとダークの配色で開いて、違反がない", async ({
    page,
  }): Promise<void> => {
    // 開いているメニューだけを検査する。選んでいない項目のチェックは隠してあり、hidden-content が要確認に出すため外す。どの項目でも同じアイコンで、選んだ項目のものは検査される
    const axe = new AxeBuilder({ page })
        .include("[role=menu]:not([hidden])")
        .exclude("[aria-checked=false] svg")
        .options({ rules: axeRules }),
      inspect = async (colorScheme: "dark" | "light"): ReturnType<AxeBuilder["analyze"]> => {
        await page.emulateMedia({ colorScheme });
        return axe.analyze();
      };
    await page.goto("/ja/");
    await page.getByRole("button", { name: "テーマ" }).click();

    expect
      .soft(await inspect("light"), "テーマ・ライト")
      .toMatchObject({ incomplete: [], violations: [] });
    expect
      .soft(await inspect("dark"), "テーマ・ダーク")
      .toMatchObject({ incomplete: [], violations: [] });

    // 開いたテーマのメニューが言語のボタンに重なるため、閉じてから押す
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "言語" }).click();

    expect
      .soft(await inspect("light"), "言語・ライト")
      .toMatchObject({ incomplete: [], violations: [] });
    expect
      .soft(await inspect("dark"), "言語・ダーク")
      .toMatchObject({ incomplete: [], violations: [] });
  });
});
