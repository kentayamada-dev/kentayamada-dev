import { devices, expect, test } from "@playwright/test";

interface Destination {
  readonly name: string;
  readonly path: string;
}

const destinations: readonly Destination[] = [
  { name: "ブログ", path: "/ja/blog/" },
  { name: "プロジェクト", path: "/ja/projects/" },
];

test.describe("広い画面での、名前の下のリンク", { tag: "@pages" }, (): void => {
  test.use({ viewport: devices["Desktop Chrome"].viewport });

  for (const { name, path } of destinations) {
    test(name, async ({ page }): Promise<void> => {
      const link = page.getByRole("link", { exact: true, name });
      await page.goto("/ja/");

      await expect.soft(link).not.toHaveAttribute("aria-current");

      await link.click();

      await expect.soft(page).toHaveURL(path);
      await expect.soft(link).toHaveAttribute("aria-current", "page");
    });
  }
});

// 閉じたドロワーは画面の外に残るため、リンクを隠さないと、キーボードで画面の外のリンクに移ってしまう
test.describe("狭い画面での、名前の下のリンク", { tag: "@pages" }, (): void => {
  test.use({ viewport: devices["Pixel 10"].viewport });

  for (const { name, path } of destinations) {
    test(name, async ({ page }): Promise<void> => {
      const link = page.getByRole("link", { exact: true, name });
      await page.goto("/ja/");

      await expect.soft(link).toBeHidden();

      await page.getByRole("button", { name: "プロフィール" }).click();
      await link.click();

      await expect.soft(page).toHaveURL(path);
    });
  }
});
