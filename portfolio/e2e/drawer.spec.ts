import { AxeBuilder } from "@axe-core/playwright";
import { devices, expect, test } from "@playwright/test";

import { axeRules } from "./axe-rules.ts";

interface Position {
  readonly left: number;
  readonly top: number;
}

// どれもページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
// 要素の中心の、画面のなかでの位置を返す
const readCenter = (element: Readonly<Pick<Element, "getBoundingClientRect">>): Position => {
    const half = 0.5,
      { height, left, top, width } = element.getBoundingClientRect();
    return { left: left + width * half, top: top + height * half };
  },
  // ドロワーで動いているアニメーションの状態を返す。終わったアニメーションは含まれないため、動きが終わると空になる
  readDrawerAnimations = (): string[] => {
    const { document: doc } = globalThis,
      drawer = doc.querySelector("#profile") ?? doc.documentElement;
    return drawer.getAnimations().map(({ playState }): string => playState);
  },
  // ページのカードと重なるところで、ドロワーが手前にあるかを返す
  readDrawerInFront = (): boolean => {
    const { document: doc } = globalThis,
      card = doc.querySelector("[data-testid=card]") ?? doc.documentElement,
      drawer = doc.querySelector("#profile") ?? doc.documentElement,
      half = 0.5,
      { height, top } = card.getBoundingClientRect(),
      { right } = drawer.getBoundingClientRect();
    return drawer.contains(doc.elementFromPoint(right * half, top + height * half));
  },
  // ドロワーとサイドバーの両方に出す中身の、画面のなかでの上端の位置を返す
  readDrawerTops = (): number[] => {
    const { document: doc } = globalThis;
    return [
      ...doc.querySelectorAll(
        "#profile img, [data-testid=drawer-nav], [data-testid=drawer-certifications], [data-testid=drawer-links]",
      ),
    ].map((element): number => Math.round(element.getBoundingClientRect().top));
  },
  // ドロワーの後ろにあるリンクとボタンのうち、フォーカスのあるものの文字を返す
  readFocusBehind = (): string[] => {
    const { document: doc } = globalThis,
      drawer = doc.querySelector("#profile") ?? doc.documentElement;
    return [...doc.querySelectorAll("a, button")]
      .filter((element): boolean => element === doc.activeElement && !drawer.contains(element))
      .map(({ textContent }): string => textContent.trim());
  },
  // ドロワーの動きを、テストが終わるまで続く長さに延ばす
  slowDrawer = (): void => {
    const { document: doc } = globalThis,
      drawer = doc.querySelector<HTMLElement>("#profile") ?? doc.documentElement;
    drawer.style.transitionDuration = "60s";
  },
  // ドロワーを閉じ、画面の外へ滑る途中で止める。開ききる前に閉じると、動きが短くなり、止める前に終わることがあるため、開ききるのを待ってから閉じる
  stopWhileClosing = async (): Promise<void> => {
    const { document: doc } = globalThis,
      drawer = doc.querySelector<HTMLElement>("#profile") ?? doc.documentElement,
      // 動きの長さ（src/components/profile.astro の drawer の transition）を変えるときは、それより短くする
      elapsed = 40;
    await Promise.all(
      drawer.getAnimations().map(async ({ finished }): Promise<void> => {
        await finished;
      }),
    );
    drawer.hidePopover();
    for (const animation of drawer.getAnimations({ subtree: true })) {
      animation.pause();
      animation.currentTime = elapsed;
    }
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

test.describe("画面の幅で切り替わるサイドバーとドロワー", { tag: "@pages" }, (): void => {
  test.use({ viewport: devices["Desktop Chrome"].viewport });

  // 開け閉めの動きが画面の幅の切り替わりにも付くと、閉じたドロワーが一瞬だけ見える。すぐに終わる動きは見逃すため、延ばしてから幅を変える
  test("md より狭めると、すぐに画面の外に置く", async ({ page }): Promise<void> => {
    const name = page.getByRole("heading", { name: "山田健太" });
    await page.goto("/ja/");
    await page.evaluate(slowDrawer);
    await page.setViewportSize(devices["Pixel 10"].viewport);

    await expect.soft(name).not.toBeInViewport();
  });

  // 狭めたあとに続けて広げると、動きが途中から戻るだけで画面に残り、滑り込んでも気づけないため、狭い画面で読み込んでから広げる
  test("md 以上に広げると、すぐに画面に入れる", async ({ page }): Promise<void> => {
    const name = page.getByRole("heading", { name: "山田健太" });
    await page.setViewportSize(devices["Pixel 10"].viewport);
    await page.goto("/ja/");
    await page.evaluate(slowDrawer);
    await page.setViewportSize(devices["Desktop Chrome"].viewport);

    await expect.soft(name).toBeInViewport();
  });

  // 英語のページでは、名前がドロワーでだけ 2 行に折り返し、その下の位置が変わるため、日本語のページで見る。下端のリンクの位置は画面の高さで変わるため、幅だけを変える
  test("ドロワーを開いたまま md 以上に広げても、中身の縦の位置を変えない", async ({
    page,
  }): Promise<void> => {
    await page.setViewportSize(devices["Pixel 10"].viewport);
    await page.goto("/ja/blog/");
    await page.getByRole("button", { name: "プロフィール" }).click();
    const before = await page.evaluate(readDrawerTops),
      {
        viewport: { height },
      } = devices["Pixel 10"],
      {
        viewport: { width },
      } = devices["Desktop Chrome"];
    await page.setViewportSize({ height, width });

    await expect.soft(page.getByRole("button", { name: "閉じる" })).toBeHidden();
    // 幅が変わってからドロワーが閉じるまでのあいだに読むと、途中の位置になることがあるため、そろうのを待つ
    await expect
      .poll(async (): Promise<number[]> => {
        const tops = await page.evaluate(readDrawerTops);
        return tops;
      })
      .toStrictEqual(before);
  });
});

// 閉じ終わったあとの表示を確かめるだけでは、滑っているあいだに中身が先に消えても、カードの後ろに回っても気づけない
test.describe("閉じて滑っているドロワー", { tag: "@pages" }, (): void => {
  test.use({ viewport: devices["Pixel 10"].viewport });

  test("中身を見せたまま、ページのカードの手前に出す", async ({ page }): Promise<void> => {
    await page.goto("/ja/blog/");
    await page.getByRole("button", { name: "プロフィール" }).click();
    await page.evaluate(stopWhileClosing);

    expect.soft(await page.evaluate(readDrawerInFront)).toBe(true);
    await expect.soft(page.getByTestId("drawer-bar")).toBeVisible();
    await expect.soft(page.getByTestId("drawer-nav")).toBeVisible();
    await expect.soft(page.getByTestId("drawer-certifications")).toBeVisible();
    await expect.soft(page.getByTestId("drawer-links")).toBeVisible();
  });
});

// 開いたドロワーは、背景を暗くしてページに重ねる。後ろを操作できると、見えにくいところにフォーカスが移るか、閉じるつもりで押した場所のボタンが動く
test.describe("開いたドロワーの後ろ", { tag: "@pages" }, (): void => {
  test.use({ viewport: devices["Pixel 10"].viewport });

  test("ドロワーの端から Tab で移っても、後ろのリンクとボタンに移らない", async ({
    page,
  }): Promise<void> => {
    await page.goto("/ja/");
    await page.getByRole("button", { name: "プロフィール" }).click();
    await page.getByTestId("drawer-links").getByRole("link", { name: "GitHub" }).focus();
    await page.keyboard.press("Tab");

    expect.soft(await page.evaluate(readFocusBehind), "末尾から先へ").toStrictEqual([]);

    await page.getByTestId("drawer-bar").getByRole("link", { name: "kentayamada.dev" }).focus();
    await page.keyboard.press("Shift+Tab");

    expect.soft(await page.evaluate(readFocusBehind), "先頭から前へ").toStrictEqual([]);
  });

  test("後ろのボタンに重なるところを押すと、ボタンは動かさずに閉じる", async ({
    page,
  }): Promise<void> => {
    await page.goto("/ja/");
    const { left, top } = await page.getByRole("button", { name: "テーマ" }).evaluate(readCenter);
    await page.getByRole("button", { name: "プロフィール" }).click();
    await page.mouse.click(left, top);

    await expect.soft(page.getByRole("button", { name: "閉じる" })).toBeHidden();
    await expect.soft(page.getByRole("menu")).toBeHidden();
  });

  // 後ろを止めたまま閉じると、フォーカスを戻せず、ページのどこも操作できなくなる
  test("キーボードで開いて閉じると、開くボタンにフォーカスを戻す", async ({
    page,
  }): Promise<void> => {
    const opener = page.getByRole("button", { name: "プロフィール" });
    await page.goto("/ja/");
    await opener.focus();
    await page.keyboard.press("Enter");

    await expect.soft(page.getByRole("button", { name: "閉じる" })).toBeFocused();

    await page.keyboard.press("Escape");

    await expect.soft(opener).toBeFocused();
  });
});

test.describe("資格のバッジと下端のリンク", { tag: "@pages" }, (): void => {
  test.use({ viewport: devices["Pixel 10"].viewport });

  // 閉じたドロワーは画面の外に残るため、どれも隠さないと、キーボードで画面の外のリンクに移ってしまう
  test("ドロワーを閉じているあいだは隠し、開くと見せる", async ({ page }): Promise<void> => {
    const badge = page.getByRole("link", { name: "Claude Certified Architect - Professional" }),
      links = page.getByTestId("drawer-links");
    await page.goto("/ja/");

    await expect.soft(badge).toBeHidden();
    await expect.soft(links).toBeHidden();

    await page.getByRole("button", { name: "プロフィール" }).click();

    await expect.soft(badge).toBeVisible();
    await expect.soft(links.getByRole("link")).toHaveText(["RSS", "GitHub"]);
  });
});

// 開くボタンは広い画面で、ドメインと閉じるボタンの行とブログ・記事・プロジェクトへのリンクと資格の欄と RSS フィードと GitHub へのリンクは閉じているあいだ隠れていて、ページ全体の検査では調べられないため、それぞれが見える状態で検査する。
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
    // 記事へのリンクも検査するため、最初から開いているブログのページで見る
    await page.goto("/ja/blog/");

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
