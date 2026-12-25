import { expect, test } from "@playwright/test";

interface CardList {
  readonly path: string;
  readonly title: string;
}

const lists: readonly CardList[] = [
    { path: "/ja/blog/", title: "ブログ" },
    { path: "/ja/projects/", title: "プロジェクト" },
  ],
  none = 0,
  readHrefs = (elements: readonly Readonly<Pick<Element, "getAttribute">>[]): (string | null)[] =>
    elements.map((element): string | null => element.getAttribute("href"));

test.describe("カードの余白も、カードのリンクになる", { tag: "@pages" }, (): void => {
  for (const { path, title } of lists) {
    test(title, async ({ page }): Promise<void> => {
      await page.goto(path);
      const cards = page.getByTestId("card"),
        hrefs = await cards.getByRole("link").evaluateAll(readHrefs),
        reached = await cards.evaluateAll((elements): (string | null)[] =>
          elements.map((element): string | null => {
            element.scrollIntoView();
            // カードの左上の角から、余白のなかに収まる距離（px）
            const corner = 8,
              { left, top } = element.getBoundingClientRect(),
              hit = element.ownerDocument.elementFromPoint(left + corner, top + corner) ?? element,
              link = hit.closest("a") ?? element;
            return link.getAttribute("href");
          }),
        );

      await expect.soft(cards).not.toHaveCount(none);

      expect.soft(reached).toStrictEqual(hrefs);
    });
  }
});
