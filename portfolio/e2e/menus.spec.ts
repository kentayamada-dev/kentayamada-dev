import { AxeBuilder } from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

import { axeRules } from "./axe-rules.ts";

interface Gap {
  readonly x: number;
  readonly y: number;
}

// 開いたメニューの左上の角が、ボタンの左下の角からどれだけ離れているかを返す。位置は小数になるため、四捨五入して比べる
const gapBelow = async (page: Readonly<Pick<Page, "getByRole">>, name: string): Promise<Gap> => {
    const [button, menu] = await Promise.all([
      page.getByRole("button", { name }).boundingBox(),
      page.getByRole("menu").boundingBox(),
    ]);
    if (button === null || menu === null) {
      return { x: Number.NaN, y: Number.NaN };
    }
    return { x: Math.round(menu.x - button.x), y: Math.round(menu.y - button.y - button.height) };
  },
  // ページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
  readScrollY = (): number => globalThis.scrollY,
  // resize のイベントは、次に描くときに、描く前のコールバックより先に送られるため、1 回描くのを待ってから位置を見る
  // https://github.com/whatwg/html/blob/da2035843288f2058aadf19d7b9bba80e7bc2502/source#L125126-L125181
  waitForFrame = async (): Promise<void> => {
    await new Promise<void>((resolve): void => {
      globalThis.requestAnimationFrame((): void => {
        resolve();
      });
    });
  };

// 閉じたメニューは隠れていて、ページ全体の検査では調べられないため、開いてから検査する。このテストをやめるときは、e2e/pages.spec.ts でメニューを検査から外すのもやめる
test.describe("開いたメニューのアクセシビリティ", { tag: "@pages" }, (): void => {
  test("どのメニューも、ライトとダークの配色で開いて、違反がない", async ({
    page,
  }): Promise<void> => {
    // 開いているメニューだけを検査する。選んでいない項目のチェックは隠してあり、hidden-content が要確認に出すため外す。どの項目でも同じアイコンで、選んだ項目のものは検査される
    const axe = new AxeBuilder({ page })
        .include("[role=menu]:popover-open")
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

test.describe("開いたメニューの位置", { tag: "@pages" }, (): void => {
  test("ボタンのすぐ下に開き、窓の大きさが変わってもボタンについていく", async ({
    page,
  }): Promise<void> => {
    await page.goto("/ja/");
    await page.getByRole("button", { name: "テーマ" }).click();

    expect.soft(await gapBelow(page, "テーマ"), "開いたとき").toStrictEqual({ x: 0, y: 8 });

    await page.setViewportSize({ height: 500, width: 700 });
    await page.evaluate(waitForFrame);

    expect
      .soft(await gapBelow(page, "テーマ"), "窓の大きさが変わったあと")
      .toStrictEqual({ x: 0, y: 8 });
  });

  test("画面が低く、ページを動かしてから開いても、ボタンのすぐ下に出る", async ({
    page,
  }): Promise<void> => {
    await page.setViewportSize({ height: 300, width: 400 });
    await page.goto("/ja/");
    await page.getByRole("button", { name: "言語" }).click();

    expect.soft(await page.evaluate(readScrollY), "ページを動かした量").toBeGreaterThan(0);
    expect.soft(await gapBelow(page, "言語"), "開いたとき").toStrictEqual({ x: 0, y: 8 });
  });
});
