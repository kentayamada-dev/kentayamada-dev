import { devices, expect, test } from "@playwright/test";

const {
    "Desktop Chrome": {
      viewport: { width },
    },
    "Pixel 10": { viewport: narrow },
  } = devices,
  // どれもページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
  // ドロワーと中身のトランジションの始まりを、テストが終わるまで遅らせ、動く前の見た目で止める
  holdTransitions = (): void => {
    const { document: doc } = globalThis;
    for (const element of doc.querySelectorAll<HTMLElement>("#profile, #profile *")) {
      element.style.transitionDelay = "60s";
    }
  },
  readShadow = (): string => {
    const { document: doc } = globalThis,
      drawer = doc.querySelector("#profile") ?? doc.documentElement;
    return globalThis.getComputedStyle(drawer).boxShadow;
  },
  // ドロワーとサイドバーの両方に出す中身の、画面のなかでの上端の位置を返す
  readTops = (): number[] => {
    const { document: doc } = globalThis;
    return [
      ...doc.querySelectorAll(
        "#profile img, [data-testid=drawer-nav], [data-testid=drawer-certifications], [data-testid=drawer-links]",
      ),
    ].map((element): number => Math.round(element.getBoundingClientRect().top));
  },
  // 下端のリンクの位置は画面の高さで変わるため、幅だけを変える
  wide = { height: narrow.height, width };

// 開け閉めの動きが画面の幅の切り替わりにも付くと、一瞬だけ見えて終わり、終わったあとの表示を確かめても気づけないため、動く前で止めて見る
test.describe("閉じたまま切り替わるサイドバーとドロワー", { tag: "@pages" }, (): void => {
  test("md より狭めると、すぐに画面の外に置く", async ({ page }): Promise<void> => {
    await page.setViewportSize(wide);
    await page.goto("/ja/");
    await page.evaluate(holdTransitions);
    await page.setViewportSize(narrow);

    await expect.soft(page.getByRole("heading", { name: "山田健太" })).not.toBeInViewport();
  });

  test("md 以上に広げると、すぐに画面に入れて中身を見せる", async ({ page }): Promise<void> => {
    await page.setViewportSize(narrow);
    await page.goto("/ja/");
    await page.evaluate(holdTransitions);
    await page.setViewportSize(wide);

    await expect.soft(page.getByRole("heading", { name: "山田健太" })).toBeInViewport();
    await expect.soft(page.getByTestId("drawer-nav")).toBeVisible();
  });
});

test.describe("開いたままサイドバーに切り替わるドロワー", { tag: "@pages" }, (): void => {
  // 英語のページでは、名前がドロワーでだけ 2 行に折り返し、その下の位置が変わるため、日本語のページで見る
  test("md 以上に広げても、中身の縦の位置を変えない", async ({ page }): Promise<void> => {
    await page.setViewportSize(narrow);
    await page.goto("/ja/blog/");
    await page.getByRole("button", { name: "プロフィール" }).click();
    const before = await page.evaluate(readTops);
    await page.setViewportSize(wide);

    await expect.soft(page.getByRole("button", { name: "閉じる" })).toBeHidden();
    // 幅が変わってからドロワーが閉じるまでのあいだに読むと、途中の位置になることがあるため、そろうのを待つ
    await expect
      .poll(async (): Promise<number[]> => {
        const tops = await page.evaluate(readTops);
        return tops;
      })
      .toStrictEqual(before);
  });

  test("md 以上に広げると、影をすぐに消す", async ({ page }): Promise<void> => {
    await page.setViewportSize(narrow);
    await page.goto("/ja/");
    await page.getByRole("button", { name: "プロフィール" }).click();
    await page.evaluate(holdTransitions);
    await page.setViewportSize(wide);

    await expect
      .poll(async (): Promise<string> => {
        const shadow = await page.evaluate(readShadow);
        return shadow;
      })
      .toBe("none");
  });
});
