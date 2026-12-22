import { expect, test } from "@playwright/test";

// 検証用。マージしない
const supportsAnchor = (): boolean => globalThis.CSS.supports("anchor-name", "--a");

test.describe("検証用のアンカー配置", { tag: "@pages" }, (): void => {
  test("どのブラウザも対応している", async ({ page }): Promise<void> => {
    await page.goto("/ja/");

    expect.soft(await page.evaluate(supportsAnchor)).toBe(true);
  });
});
