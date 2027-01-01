import { AxeBuilder } from "@axe-core/playwright";
import { devices, expect, test } from "@playwright/test";

import { axeRules } from "./axe-rules.ts";
import { pages } from "./built-pages.ts";

interface Target {
  readonly path: string;
  readonly testId: string;
  readonly title: string;
}

// ページのなかで動く関数（canHover と readBackgrounds）も、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
const canHover = (): boolean => globalThis.matchMedia("(hover: hover)").matches,
  // 記事を足すか消しても直さずに済むよう、目次を検査する記事は、ビルドしたページから選ぶ
  { path: article } = pages.find(({ path }): boolean => /\/blog\/./v.test(path)) ?? { path: "" },
  // サイドバーのリンクのうち、いまのページのリンクと、マウスを乗せたリンクの背景色を返す
  readBackgrounds = (): string[] =>
    [
      ...globalThis.document.querySelectorAll(
        "[data-testid=drawer-nav] :is(a[aria-current=page], a:hover)",
      ),
    ].map((element): string => globalThis.getComputedStyle(element).backgroundColor),
  targets: readonly Target[] = [
    { path: "/ja/blog/", testId: "card", title: "ブログのカード" },
    { path: "/ja/projects/", testId: "card", title: "プロジェクトのカード" },
    { path: "/ja/projects/", testId: "drawer-nav", title: "ブログとプロジェクトへのリンク" },
    { path: "/ja/blog/", testId: "post-tree", title: "サイドバーの記事へのリンク" },
    { path: article, testId: "toc", title: "記事の目次" },
  ];

// ページ全体の検査はマウスを乗せずに動くため、乗せたときだけ変わる色は、乗せてから検査する。メニューの項目は、e2e/menus.spec.ts で開いて乗せる。
// 色の変わる hover: のクラスを足すときは、ここにも足す。axe は文字のコントラストだけを調べるため、アイコンだけのボタンは入れない
test.describe("マウスを乗せても、アクセシビリティの違反がない", { tag: "@pages" }, (): void => {
  // Tailwind の hover: は、スマートフォンをまねる設定では効かず、色が変わらないまま通るため、どのプロジェクトでも、マウスで操作する広い画面にする
  // https://github.com/tailwindlabs/tailwindcss/blob/v4.3.5/packages/tailwindcss/src/variants.ts#L781 https://github.com/microsoft/playwright/blob/v1.66.0/tests/library/browsercontext-viewport-mobile.spec.ts#L156-L179
  test.use({ hasTouch: false, isMobile: false, viewport: devices["Desktop Chrome"].viewport });

  for (const { path, testId, title } of targets) {
    test(title, async ({ page }): Promise<void> => {
      await page.goto(path);
      const anchors = page.getByTestId(testId).getByRole("link"),
        [anchor = anchors] = await anchors.all(),
        inspect = async (colorScheme: "dark" | "light"): ReturnType<AxeBuilder["analyze"]> => {
          await page.emulateMedia({ colorScheme });
          await anchor.hover();
          return new AxeBuilder({ page })
            .include(`[data-testid=${testId}]`)
            .options({ rules: axeRules })
            .analyze();
        };

      expect.soft(await page.evaluate(canHover)).toBe(true);
      expect
        .soft(await inspect("light"), "ホバー・ライト")
        .toMatchObject({ incomplete: [], violations: [] });
      expect
        .soft(await inspect("dark"), "ホバー・ダーク")
        .toMatchObject({ incomplete: [], violations: [] });
    });
  }
});

test.describe("サイドバーで、いまのページの隣にマウスを乗せたとき", { tag: "@pages" }, (): void => {
  test.use({ hasTouch: false, isMobile: false, viewport: devices["Desktop Chrome"].viewport });

  // 同じ色だと、すき間なく並ぶ 2 つのリンクがつながって見え、境目がわからなくなる。色は配色ごとに決めるため、両方で見る
  test("ライトとダークの配色で、2 つのリンクの背景を違う色にする", async ({
    page,
  }): Promise<void> => {
    await page.goto("/ja/blog/");
    const anchors = page.getByTestId("post-tree").getByRole("link"),
      [anchor = anchors] = await anchors.all(),
      both = 2,
      countColors = async (colorScheme: "dark" | "light"): Promise<number> => {
        await page.emulateMedia({ colorScheme });
        await anchor.hover();
        return new Set(await page.evaluate(readBackgrounds)).size;
      };

    expect.soft(await countColors("light"), "ライト").toBe(both);
    expect.soft(await countColors("dark"), "ダーク").toBe(both);
  });
});
