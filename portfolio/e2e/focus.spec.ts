import { expect, test } from "@playwright/test";

interface FocusRing {
  readonly focusVisible: boolean;
  readonly inTextColor: boolean;
  readonly style: string;
  readonly width: string;
}

interface Focused {
  readonly ring: FocusRing;
  readonly text: string;
}

// フォーカスのある要素の文字と、その枠を返す。キーボードで移したときに枠を出す状態かも、:focus-visible に当たるかで返す。
// ページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
const readFocus = (): Focused => {
  const { document: doc } = globalThis,
    element = doc.activeElement ?? doc.documentElement,
    { color, outlineColor, outlineStyle, outlineWidth } = globalThis.getComputedStyle(element),
    // アイコンの SVG に字を書いても、aria-hidden で読み上げから外した中身は要素の名前にならないため、その文字は含めない
    text = [...element.childNodes]
      .filter(
        (child) =>
          !(child instanceof globalThis.Element && child.getAttribute("aria-hidden") === "true"),
      )
      .map((child) => child.textContent)
      .join("")
      .trim();
  return {
    ring: {
      focusVisible: element.matches(":focus-visible"),
      inTextColor: outlineColor === color,
      style: outlineStyle,
      width: outlineWidth,
    },
    text,
  };
};

// ブラウザの既定の枠は、描き方がブラウザごとに違うため、どのブラウザでも同じ実線になるかを見る
test.describe("キーボードで移ったときの枠", { tag: "@pages" }, (): void => {
  test("リンクとボタンに、文字と同じ色の 2px の実線を付ける", async ({ page }): Promise<void> => {
    const ring = { focusVisible: true, inTextColor: true, style: "solid", width: "2px" };
    await page.goto("/ja/");
    await page.keyboard.press("Tab");

    expect.soft(await page.evaluate(readFocus)).toStrictEqual({ ring, text: "kentayamada.dev" });

    await page.keyboard.press("Tab");

    expect.soft(await page.evaluate(readFocus)).toStrictEqual({ ring, text: "テーマ" });

    await page.keyboard.press("Tab");

    expect.soft(await page.evaluate(readFocus)).toStrictEqual({ ring, text: "言語" });

    await page.keyboard.press("Tab");

    expect.soft(await page.evaluate(readFocus)).toStrictEqual({ ring, text: "GitHub" });
  });

  test("メニューの項目にも、同じ枠を付ける", async ({ page }): Promise<void> => {
    const ring = { focusVisible: true, inTextColor: true, style: "solid", width: "2px" };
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
