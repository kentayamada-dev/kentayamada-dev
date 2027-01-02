import { AxeBuilder } from "@axe-core/playwright";
import { devices, expect, test } from "@playwright/test";

import { axeRules } from "./axe-rules.ts";

interface Placement {
  readonly below: string;
  readonly right: string;
}

// どれもページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
// 開いているメニューの右上の角が、それを開いたボタンの右下の角から、右と下にどれだけ離れているかを返す。位置は小数になるため、四捨五入する
const readPlacement = (): Placement => {
    const { document: doc } = globalThis,
      menu = doc.querySelector("[role=menu]:popover-open") ?? doc.documentElement,
      opener = doc.querySelector(`[popovertarget="${menu.id}"]`) ?? doc.documentElement,
      { right: menuRight, top: menuTop } = menu.getBoundingClientRect(),
      { bottom: openerBottom, right: openerRight } = opener.getBoundingClientRect();
    return {
      below: `${String(Math.round(menuTop - openerBottom))}px`,
      right: `${String(Math.round(menuRight - openerRight))}px`,
    };
  },
  // ページに届いた click のイベントの最後に、フォーカスのある要素の文字を html に記録する。ボタンの既定の動作は、イベントのあとで動く
  recordFocusOnClick = (): void => {
    const { document: doc } = globalThis;
    globalThis.addEventListener("click", (): void => {
      const focused = doc.activeElement ?? doc.body;
      doc.documentElement.dataset["focusOnClick"] = focused.textContent.trim();
    });
  },
  scrollToEnd = (): void => {
    const { document: doc } = globalThis;
    globalThis.scrollTo({ top: doc.documentElement.scrollHeight });
  };

// 閉じたメニューは隠れていて、ページ全体の検査では調べられないため、開いてから検査する。このテストをやめるときは、e2e/pages.spec.ts でメニューを検査から外すのもやめる
test.describe("開いたメニューのアクセシビリティ", { tag: "@pages" }, (): void => {
  test("どのメニューも、ライトとダークの配色で開いて、項目にマウスを乗せても、違反がない", async ({
    page,
  }): Promise<void> => {
    // 開いているメニューだけを検査する。選んでいない項目のチェックは隠してあり、hidden-content が要確認に出すため外す。どの項目でも同じアイコンで、選んだ項目のものは検査される
    const axe = new AxeBuilder({ page })
        .include("[role=menu]:popover-open")
        .exclude("[aria-checked=false] svg")
        .options({ rules: axeRules }),
      inspect = async (colorScheme: "dark" | "light"): ReturnType<AxeBuilder["analyze"]> => {
        await page.emulateMedia({ colorScheme });
        // 選んだ項目は、どのメニューにも 1 つだけある。乗せたときの色は、スマートフォンをまねる設定では変わらず、残りのプロジェクトで検査される
        await page.getByRole("menuitemradio", { checked: true }).hover();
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
  test("ボタンのすぐ下に、右端をボタンにそろえて開く", async ({ page }): Promise<void> => {
    await page.goto("/ja/");
    await page.getByRole("button", { name: "テーマ" }).click();

    expect.soft(await page.evaluate(readPlacement)).toStrictEqual({ below: "8px", right: "0px" });
  });

  // ボタンのあるヘッダーは、ページを動かしても画面の上に残る
  test("ページを動かしても、ボタンから離れない", async ({ page }): Promise<void> => {
    await page.setViewportSize(devices["iPhone SE landscape"].viewport);
    await page.goto("/ja/");
    await page.getByRole("button", { name: "言語" }).click();
    await page.evaluate(scrollToEnd);

    await expect.soft(page.getByRole("heading", { name: "略歴" })).not.toBeInViewport();

    expect.soft(await page.evaluate(readPlacement)).toStrictEqual({ below: "8px", right: "0px" });
  });

  // 画面が md より狭いときは、ボタンが画面の右端から動かず、位置を直さなくても合うため、サイドバーの出る幅で見る
  test("窓の大きさが変わっても、ボタンについていく", async ({ page }): Promise<void> => {
    await page.setViewportSize(devices["Desktop Chrome"].viewport);
    await page.goto("/ja/");
    await page.getByRole("button", { name: "言語" }).click();
    await page.setViewportSize(devices["iPad Mini landscape"].viewport);

    // 窓の大きさが変わると、メニューの位置は resize のイベントで直す。そのイベントは次に描くときに送られるため、合うまで読み直す
    // https://github.com/whatwg/html/blob/da2035843288f2058aadf19d7b9bba80e7bc2502/source#L125126-L125181
    await expect
      .poll(async (): Promise<Placement> => {
        const placement = await page.evaluate(readPlacement);
        return placement;
      })
      .toStrictEqual({ below: "8px", right: "0px" });
  });
});

// 開いてから別のタスクで項目に移すと、そのあいだに押したキーがボタンに届くため、押した click のイベントのうちに移ることを見る
test.describe("開いたメニューへのフォーカス", { tag: "@pages" }, (): void => {
  test("ボタンを押すと、その場で最初の項目に移る", async ({ page }): Promise<void> => {
    const html = page.getByRole("document");
    await page.goto("/ja/");
    await page.evaluate(recordFocusOnClick);

    await page.getByRole("button", { name: "言語" }).click();

    await expect.soft(html).toHaveAttribute("data-focus-on-click", "日本語");

    await page.getByRole("button", { name: "テーマ" }).click();

    await expect.soft(html).toHaveAttribute("data-focus-on-click", "ライトテーマ");
  });
});
