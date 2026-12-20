import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { axeRules } from "./axe-rules.ts";

// 閉じたメニューは隠れていて、ページ全体の検査では調べられないため、開いてから検査する。このテストをやめるときは、e2e/pages.spec.ts でメニューを検査から外すのもやめる
test.describe("開いたメニューのアクセシビリティ", { tag: "@pages" }, (): void => {
  for (const { button, kind } of [
    { button: "テーマ", kind: "theme" },
    { button: "言語", kind: "locale" },
  ]) {
    test(`${button}のメニューを、ライトとダークの配色で開いても、違反がない`, async ({
      page,
    }): Promise<void> => {
      // 選んでいない項目のチェックは隠してあり、hidden-content が要確認に出すため外す。どの項目でも同じアイコンで、選んだ項目のものは検査される
      const axe = new AxeBuilder({ page })
        .include(`[data-menu=${kind}] [role=menu]`)
        .exclude("[aria-checked=false] svg")
        .options({ rules: axeRules });
      await page.emulateMedia({ colorScheme: "light" });
      await page.goto("/ja/");
      await page.getByRole("button", { name: button }).click();

      expect.soft(await axe.analyze(), "ライト").toMatchObject({ incomplete: [], violations: [] });

      await page.emulateMedia({ colorScheme: "dark" });

      expect.soft(await axe.analyze(), "ダーク").toMatchObject({ incomplete: [], violations: [] });
    });
  }
});
