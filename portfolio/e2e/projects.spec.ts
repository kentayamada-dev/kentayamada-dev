import { expect, test } from "@playwright/test";

const readHrefs = (
  elements: readonly Readonly<Pick<Element, "getAttribute">>[],
): (string | null)[] => elements.map((element): string | null => element.getAttribute("href"));

// ピンは GitHub で変わるため、リポジトリの名前や数をテストに書かない
test.describe("プロジェクトの一覧", { tag: "@pages" }, (): void => {
  test("どの言語のページも、GitHub の同じリポジトリに同じ順でリンクする", async ({
    context,
  }): Promise<void> => {
    const [english = [], japanese = []] = await Promise.all(
      ["/en/projects/", "/ja/projects/"].map(async (path): Promise<(string | null)[]> => {
        const tab = await context.newPage();
        await tab.goto(path);
        return tab.getByRole("main").getByRole("link").evaluateAll(readHrefs);
      }),
    );

    expect.soft(japanese).toStrictEqual(english);
    expect
      .soft(japanese)
      .toContainEqual(expect.stringMatching(/^https:\/\/github\.com\/[^\/]+\/[^\/]+$/v));
  });

  test("カードの余白も、リポジトリへのリンクになる", async ({ page }): Promise<void> => {
    await page.goto("/ja/projects/");
    const cards = page.getByTestId("pin"),
      hrefs = await cards.getByRole("link").evaluateAll(readHrefs),
      reached = await cards.evaluateAll((elements): string[] =>
        elements.map((element): string => {
          element.scrollIntoView();
          // カードの左上の角から、余白のなかに収まる距離（px）
          const inside = 8,
            { left, top } = element.getBoundingClientRect(),
            target = element.ownerDocument.elementFromPoint(left + inside, top + inside);
          return target?.closest("a")?.getAttribute("href") ?? "";
        }),
      );

    expect.soft(reached).toStrictEqual(hrefs);
  });
});
