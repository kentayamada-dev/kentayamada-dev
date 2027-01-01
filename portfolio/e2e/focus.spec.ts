import { devices, expect, test } from "@playwright/test";

interface BadgeRing {
  readonly cut: boolean;
  readonly focusVisible: boolean;
}

interface FocusRing {
  readonly color: string;
  readonly focusVisible: boolean;
  readonly style: string;
  readonly width: string;
}

interface Focused {
  readonly ring: FocusRing;
  readonly text: string;
}

interface FocusedBadge {
  readonly names: readonly string[];
  readonly ring: BadgeRing;
}

// どれもページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
// フォーカスのある資格のバッジの名前と、その枠が、スクロールを指定したサイドバーの縁で切れるかを返す
const readBadge = (): FocusedBadge => {
    const { document: doc } = globalThis,
      badge = doc.activeElement ?? doc.documentElement,
      box = badge.getBoundingClientRect(),
      drawer = doc.querySelector("#profile") ?? doc.documentElement,
      edge = drawer.getBoundingClientRect(),
      { outlineOffset, outlineWidth } = globalThis.getComputedStyle(badge),
      // バッジの上下左右の端が、縁からどれだけ外に出ているか。縁の内側にあるときは負になる
      overs = [
        edge.top - box.top,
        box.right - edge.right,
        box.bottom - edge.bottom,
        edge.left - box.left,
      ],
      reach = Number(outlineOffset.replace("px", "")) + Number(outlineWidth.replace("px", ""));
    return {
      names: [...badge.querySelectorAll("img")].map(({ alt }): string => alt),
      ring: {
        // 位置は小数になるため、四捨五入して比べる
        cut: overs.some((over): boolean => Math.round(over) > -reach),
        focusVisible: badge.matches(":focus-visible"),
      },
    };
  },
  // フォーカスのある要素の文字と、その枠を返す。キーボードで移したときに枠を出す状態かも、:focus-visible に当たるかで返す
  readFocus = (): Focused => {
    const { document: doc } = globalThis,
      element = doc.activeElement ?? doc.documentElement,
      { outlineColor, outlineStyle, outlineWidth } = globalThis.getComputedStyle(element);
    return {
      ring: {
        color: outlineColor,
        focusVisible: element.matches(":focus-visible"),
        style: outlineStyle,
        width: outlineWidth,
      },
      text: element.textContent.trim(),
    };
  };

// ブラウザの既定の枠は、描き方がブラウザごとに違うため、どのブラウザでも同じ実線になるかを見る
test.describe("キーボードで移ったときの枠", { tag: "@pages" }, (): void => {
  // 画面が md より狭いときは、ドメインの前にドロワーを開くボタンが入るため、広い画面で確かめる
  test.use({ viewport: devices["Desktop Chrome"].viewport });

  test("リンクとボタンに、同じ色の 2px の実線を付ける", async ({ page }): Promise<void> => {
    const ring = { color: "rgb(31, 35, 40)", focusVisible: true, style: "solid", width: "2px" };
    await page.goto("/ja/");
    await page.keyboard.press("Tab");

    expect.soft(await page.evaluate(readFocus)).toStrictEqual({ ring, text: "kentayamada.dev" });

    await page.keyboard.press("Tab");

    expect.soft(await page.evaluate(readFocus)).toStrictEqual({ ring, text: "テーマ" });

    await page.keyboard.press("Tab");

    expect.soft(await page.evaluate(readFocus)).toStrictEqual({ ring, text: "言語" });

    // サイドバーの下端のリンクは、ほかのリンクを挟んで離れているため、Tab で順に移らず、直接移す
    await page.getByRole("link", { exact: true, name: "GitHub" }).focus();

    expect.soft(await page.evaluate(readFocus)).toStrictEqual({ ring, text: "GitHub" });
  });

  test("メニューの項目にも、同じ枠を付ける", async ({ page }): Promise<void> => {
    const ring = { color: "rgb(31, 35, 40)", focusVisible: true, style: "solid", width: "2px" };
    await page.goto("/ja/");
    await page.getByRole("button", { name: "テーマ" }).focus();
    await page.keyboard.press("Enter");

    expect.soft(await page.evaluate(readFocus)).toStrictEqual({ ring, text: "ライトテーマ" });

    await page.keyboard.press("ArrowDown");

    expect.soft(await page.evaluate(readFocus)).toStrictEqual({ ring, text: "ダークテーマ" });

    await page.keyboard.press("ArrowDown");

    expect.soft(await page.evaluate(readFocus)).toStrictEqual({ ring, text: "システムテーマ" });
  });
});

test.describe("狭い画面でキーボードで移ったときの枠", { tag: "@pages" }, (): void => {
  // ドロワーを開くボタンは、画面が md より狭いときだけ出る。
  // 幅を test.use で決めると、書き出しが広い画面のテストと同じになり、jscpd に重複と報告されるため、テストのなかで決める
  test("ドロワーを開くボタンと、開いて移る閉じるボタンにも同じ枠を付ける", async ({
    page,
  }): Promise<void> => {
    const ring = { color: "rgb(31, 35, 40)", focusVisible: true, style: "solid", width: "2px" };
    await page.setViewportSize(devices["Pixel 10"].viewport);
    await page.goto("/ja/");
    await page.keyboard.press("Tab");

    expect.soft(await page.evaluate(readFocus)).toStrictEqual({ ring, text: "プロフィール" });

    await page.keyboard.press("Enter");

    expect.soft(await page.evaluate(readFocus)).toStrictEqual({ ring, text: "閉じる" });
  });
});

test.describe("ダークの配色で見る枠", { tag: "@pages" }, (): void => {
  test.use({ colorScheme: "dark", viewport: devices["Desktop Chrome"].viewport });

  // 枠の色は配色ごとに決めるため、ダークの色を決め忘れると、暗い枠が暗い背景に溶けて見えなくなる
  test("ダークの背景で見える明るい色にする", async ({ page }): Promise<void> => {
    const ring = { color: "rgb(240, 246, 252)", focusVisible: true };
    await page.goto("/ja/");
    await page.keyboard.press("Tab");

    expect.soft(await page.evaluate(readFocus)).toMatchObject({ ring });
  });
});

test.describe("サイドバーの縁で見る枠", { tag: "@pages" }, (): void => {
  // 枠の色と太さが合っていても、縁で切れると、どこにいるのかがわかりにくくなるため。
  // 上下は、移ったときのスクロールが縁で止まると切れやすい。スクロールせずにバッジが見える高さでは気づけないため、サイドバーが出る幅で、それより低くする
  test("低い画面で資格のバッジに移っても、枠が切れない", async ({ page }): Promise<void> => {
    const height = 240,
      ring = { cut: false, focusVisible: true };
    await page.setViewportSize({ height, width: devices["Desktop Chrome"].viewport.width });
    await page.goto("/ja/");
    // Firefox は、スクロールできる要素そのものにも Tab で止まり、サイドバーの外からはバッジにすぐ移れないため、なかのバッジから移り始める
    // https://github.com/mozilla-firefox/firefox/blob/FIREFOX_149_0_RELEASE/layout/generic/nsIFrame.cpp#L11528-L11541
    await page.getByRole("link", { name: "Claude Certified Associate - Foundations" }).focus();
    await page.keyboard.press("Shift+Tab");

    expect
      .soft(await page.evaluate(readBadge))
      .toStrictEqual({ names: ["Claude Certified Architect - Professional"], ring });

    await page.keyboard.press("Tab");

    expect
      .soft(await page.evaluate(readBadge))
      .toStrictEqual({ names: ["Claude Certified Associate - Foundations"], ring });

    await page.keyboard.press("Tab");

    expect
      .soft(await page.evaluate(readBadge))
      .toStrictEqual({ names: ["Claude Certified Developer - Foundations"], ring });
  });
});
