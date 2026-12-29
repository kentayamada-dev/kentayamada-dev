import { devices, expect, test } from "@playwright/test";

interface Language {
  readonly closeLabel: string;
  readonly openLabel: string;
  readonly path: string;
  readonly title: string;
}

interface Side {
  readonly left: number;
  readonly shadow: string;
}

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
  languages: readonly Language[] = [
    {
      closeLabel: "Close",
      openLabel: "Profile",
      path: "/en/blog/",
      title: "英語のページで md 以上に広げても、中身の縦の位置を変えない",
    },
    {
      closeLabel: "閉じる",
      openLabel: "プロフィール",
      path: "/ja/blog/",
      title: "日本語のページで md 以上に広げても、中身の縦の位置を変えない",
    },
  ],
  readSide = (): Side => {
    const { document: doc } = globalThis,
      drawer = doc.querySelector("#profile") ?? doc.documentElement,
      image = drawer.querySelector("img") ?? doc.documentElement;
    return {
      left: Math.round(image.getBoundingClientRect().left),
      shadow: globalThis.getComputedStyle(drawer).boxShadow,
    };
  },
  // ドロワーとサイドバーの両方に出す中身の、画面のなかでの上端の位置を返す
  readTops = async (): Promise<number[]> => {
    const { document: doc } = globalThis;
    // 代わりのフォントで描かれているあいだは、文字の幅が違い、名前の折り返しが変わることがあるため、フォントを読み終えてから測る
    await doc.fonts.ready;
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
  // 名前の長さは言語で違い、ドロワーでだけ折り返すと、その下の位置が変わるため、どちらの言語でも見る
  for (const { closeLabel, openLabel, path, title } of languages) {
    test(title, async ({ page }): Promise<void> => {
      await page.setViewportSize(narrow);
      await page.goto(path);
      await page.getByRole("button", { name: openLabel }).click();
      const before = await page.evaluate(readTops);
      await page.setViewportSize(wide);

      await expect.soft(page.getByRole("button", { name: closeLabel })).toBeHidden();
      // 幅が変わってからドロワーが閉じるまでのあいだに読むと、途中の位置になることがあるため、そろうのを待つ
      await expect
        .poll(async (): Promise<number[]> => {
          const tops = await page.evaluate(readTops);
          return tops;
        })
        .toStrictEqual(before);
    });
  }

  test("md 以上に広げると、横に滑らせず、影も残さない", async ({ page }): Promise<void> => {
    await page.setViewportSize(wide);
    await page.goto("/ja/");
    const { left } = await page.evaluate(readSide);
    await page.setViewportSize(narrow);
    await page.getByRole("button", { name: "プロフィール" }).click();
    // 開ききる前に広げると、動く差が小さく、横に滑っても気づけないことがあるため、名前がすべて見えるまで待つ
    await expect(page.getByRole("heading", { name: "山田健太" })).toBeInViewport({ ratio: 1 });
    await page.evaluate(holdTransitions);
    await page.setViewportSize(wide);

    await expect
      .poll(async (): Promise<Side> => {
        const side = await page.evaluate(readSide);
        return side;
      })
      .toStrictEqual({ left, shadow: "none" });
  });
});
