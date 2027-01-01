import { devices, expect, test } from "@playwright/test";

interface Destination {
  readonly name: string;
  readonly narrowTitle: string;
  readonly path: string;
  readonly wideTitle: string;
}

const destinations: readonly Destination[] = [
  {
    name: "ブログ",
    narrowTitle: "狭い画面では、ブログへのリンクをドロワーに隠し、開くと押せる",
    path: "/ja/blog/",
    wideTitle: "広い画面では、押すとブログに移り、いまのページだと示す",
  },
  {
    name: "プロジェクト",
    narrowTitle: "狭い画面では、プロジェクトへのリンクをドロワーに隠し、開くと押せる",
    path: "/ja/projects/",
    wideTitle: "広い画面では、押すとプロジェクトに移り、いまのページだと示す",
  },
];

test.describe("ブログとプロジェクトへのリンク", { tag: "@pages" }, (): void => {
  for (const { name, narrowTitle, path, wideTitle } of destinations) {
    test(wideTitle, async ({ page }): Promise<void> => {
      const link = page.getByRole("link", { exact: true, name });
      await page.setViewportSize(devices["Desktop Chrome"].viewport);
      await page.goto("/ja/");

      await expect.soft(link).not.toHaveAttribute("aria-current");

      await link.click();

      await expect.soft(page).toHaveURL(path);
      await expect.soft(link).toHaveAttribute("aria-current", "page");
    });

    // 閉じたドロワーは画面の外に残るため、リンクを隠さないと、キーボードで画面の外のリンクに移ってしまう
    test(narrowTitle, async ({ page }): Promise<void> => {
      const link = page.getByRole("link", { exact: true, name });
      await page.setViewportSize(devices["Pixel 10"].viewport);
      await page.goto("/ja/");

      await expect.soft(link).toBeHidden();

      await page.getByRole("button", { name: "プロフィール" }).click();
      await link.click();

      await expect.soft(page).toHaveURL(path);
    });
  }
});
