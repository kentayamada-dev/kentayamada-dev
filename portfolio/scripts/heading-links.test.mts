import { createSatteriMarkdownProcessor, satteriHeadingIdsPlugin } from "@astrojs/markdown-satteri";
import { describe, expect, test } from "vitest";

import { withHeadingLinks } from "./heading-links.mts";

interface Rendered {
  readonly headings: readonly string[];
  readonly links: readonly string[];
}

const linkPattern = /<h[1-6][^>]*><a [^>]*href="(?<href>[^"]*)"/gv,
  // 見出しの文字を包むリンクの行き先と、目次に使う見出しの文字を返す
  render = async (markdown: string): Promise<Rendered> => {
    const processor = await createSatteriMarkdownProcessor({
        hastPlugins: [satteriHeadingIdsPlugin(), withHeadingLinks],
      }),
      { code, metadata } = await processor.render(markdown);
    return {
      headings: metadata.headings.map(({ text }): string => text),
      links: [...code.matchAll(linkPattern)].map(({ groups }): string => groups?.["href"] ?? ""),
    };
  };

describe("見出しのリンク", (): void => {
  test("見出し 2 から 6 の文字を、その見出しへのリンクにする", async (): Promise<void> => {
    const markdown = "# 題\n\n## 一\n\n### 二\n\n#### 三\n\n##### 四\n\n###### 五";

    await expect(render(markdown)).resolves.toMatchObject({
      links: ["#一", "#二", "#三", "#四", "#五"],
    });
  });

  test("同じ文字の見出しも、別々のリンクにする", async (): Promise<void> => {
    await expect(render("## まとめ\n\n## まとめ")).resolves.toMatchObject({
      links: ["#まとめ", "#まとめ-1"],
    });
  });

  test("目次に使う見出しの文字を変えない", async (): Promise<void> => {
    await expect(render("## `pnpm` を使う")).resolves.toMatchObject({
      headings: ["pnpm を使う"],
    });
  });
});

describe("リンクにしない見出しと文章", (): void => {
  test("見出しのない文章と空の文章には、リンクを足さない", async (): Promise<void> => {
    await expect(render("本文")).resolves.toStrictEqual({ headings: [], links: [] });
    await expect(render("")).resolves.toStrictEqual({ headings: [], links: [] });
  });

  // 包むと、リンクのなかにリンクが入り、ブラウザが外側のリンクを途中で閉じる
  test("リンクのある見出しは、元のリンクのまま残す", async (): Promise<void> => {
    await expect(render("## [外部](https://example.com/)")).resolves.toMatchObject({
      links: ["https://example.com/"],
    });
    await expect(render("## **[外部](https://example.com/)**")).resolves.toMatchObject({
      links: [],
    });
  });

  // 脚注の見出しは画面に出さないため、リンクにすると、見えないリンクに Tab で移れてしまう
  test("脚注の欄の見出しは、リンクにしない", async (): Promise<void> => {
    await expect(render("## 一\n\n本文[^1]\n\n[^1]: 注")).resolves.toMatchObject({
      links: ["#一"],
    });
  });
});
