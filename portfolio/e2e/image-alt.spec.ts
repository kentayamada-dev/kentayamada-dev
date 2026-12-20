import { expect, test } from "@playwright/test";

import { pages } from "./built-pages.ts";

interface PageAlts {
  readonly alts: readonly string[];
  readonly path: string;
}

// 読み上げで読まれる画像の alt を返す。
// ページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
const readAlts = (): string[] =>
  [...globalThis.document.querySelectorAll("img[alt]:not([aria-hidden])")].map(
    (image): string => image.getAttribute("alt") ?? "",
  );

// 読み上げは画像だと伝えるので、alt に画像だと示す語があると重ねて読まれる。Astro の開発ツールバーはこれを指摘するが、CI では動かず、axe-core にも同じ規則がない。
// そこで、英語は Astro と同じ語を調べ、日本語の「画像」「写真」を足す
// https://github.com/withastro/astro/blob/astro%407.4.14/packages/astro/src/runtime/client/dev-toolbar/apps/audit/rules/a11y.ts#L313-L320
test.describe("画像の alt", { tag: "@pages" }, (): void => {
  test("どのページも、画像だと示す語を入れない", async ({ context }): Promise<void> => {
    const found = await Promise.all(
        pages.map(async ({ path }): Promise<PageAlts> => {
          const tab = await context.newPage();
          await tab.goto(path);
          return { alts: await tab.evaluate(readAlts), path };
        }),
      ),
      redundant = found.flatMap(({ alts, path }): string[] =>
        alts
          .filter((alt): boolean => /\b(?:image|picture|photo)\b|画像|写真/iv.test(alt))
          .map((alt): string => `${path}: ${alt}`),
      );

    expect.soft(redundant).toStrictEqual([]);
  });
});
