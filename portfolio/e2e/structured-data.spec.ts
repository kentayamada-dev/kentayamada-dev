import { expect, test } from "@playwright/test";

import { pages } from "./built-pages.ts";

interface Author {
  readonly language: string;
  readonly name: string;
  readonly url: string;
}

interface Article {
  readonly author: Author;
  readonly path: string;
}

interface Shown {
  readonly dates: readonly string[];
  readonly descriptions: readonly string[];
  readonly items: unknown;
  readonly titles: readonly (string | null)[];
}

interface ArticleFound extends Article {
  readonly shown: Shown;
}

interface ArticleItems {
  readonly items: unknown;
  readonly path: string;
}

interface Wording {
  readonly alternateName: string;
  readonly description: string;
  readonly jobTitle: string;
  readonly name: string;
  readonly school: string;
}

interface Found {
  readonly decoded: readonly boolean[];
  readonly items: unknown;
}

interface PageFound {
  readonly found: Found;
  readonly path: string;
}

// 記事の名前や文をテストに書かずに済むよう、ページに出しているタイトル・日付・説明から、記事のページが書くはずの構造化データを返す
const articleOf = ({ author, path, shown }: ArticleFound): Record<string, unknown> => {
    const { language, name, url } = author,
      { dates, descriptions, titles } = shown,
      [datePublished, dateModified] = dates,
      [description] = descriptions,
      [headline] = titles,
      article = {
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        author: { "@type": "Person", name, url },
        datePublished,
        description,
        headline,
        inLanguage: language,
        url: `https://kentayamada.dev${path}`,
      };
    // 更新日は、記事に書いたときだけページに出る
    if (typeof dateModified === "string") {
      return Object.assign(article, { dateModified });
    }
    return article;
  },
  authors: readonly Author[] = [
    { language: "ja", name: "山田健太", url: "https://kentayamada.dev/ja/" },
    { language: "en", name: "Kenta Yamada", url: "https://kentayamada.dev/en/" },
  ],
  // 言語で変わる文に、どの言語でも同じ項目を足して、ページが書くはずの構造化データを返す。
  // 画像のファイル名にはビルドで決まるハッシュが入るため、本番のドメインつきの URL であることだけを見る
  pageOf = ({
    alternateName,
    description,
    jobTitle,
    name,
    school,
  }: Wording): Record<string, unknown> => ({
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    mainEntity: {
      "@type": "Person",
      alternateName: [alternateName],
      alumniOf: { "@type": "CollegeOrUniversity", name: school },
      description,
      image: expect.stringMatching(/^https:\/\/kentayamada\.dev\/./v),
      jobTitle,
      knowsAbout: ["React", "Next.js", "TypeScript"],
      name,
      sameAs: [
        "https://github.com/kentayamada-dev",
        "https://marketplace.visualstudio.com/publishers/kentayamada",
      ],
    },
  }),
  // 記事のページが書く構造化データと、ページに出しているタイトル・日付・説明を返す。<script> と <meta> は Playwright の role を持たないため、ページのなかで読む。
  // ページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
  readArticle = (): Shown => {
    const { document: doc } = globalThis,
      elements = doc.querySelectorAll<HTMLScriptElement>("script[type='application/ld+json']"),
      json = [...elements].map(({ text }): string => text);
    return {
      dates: [...doc.querySelectorAll("time")].map(({ dateTime }): string => dateTime),
      descriptions: [...doc.querySelectorAll<HTMLMetaElement>("meta[name=description]")].map(
        ({ content }): string => content,
      ),
      items: JSON.parse(`[${json.join(",")}]`),
      titles: [...doc.querySelectorAll("h1")].map(({ textContent }): string | null => textContent),
    };
  },
  // ページが書く構造化データと、そのなかの画像をこのブラウザで読めるかを返す。<script> は Playwright の role を持たないため、ページのなかで読む。
  // 画像は本番のドメインつきの URL で書くため、テストのサーバーからはパスで読む。読めない画像では decode() が拒否される。
  // ページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
  readStructuredData = async (): Promise<Found> => {
    const { URL: Address, document: doc } = globalThis,
      elements = doc.querySelectorAll<HTMLScriptElement>("script[type='application/ld+json']"),
      json = [...elements].map(({ text }): string => text),
      matches = [...json.join("\n").matchAll(/"image":"(?<url>[^"]+)"/gv)],
      settled = await Promise.allSettled(
        matches.map(async ({ groups: { url = "" } = {} }): Promise<void> => {
          const { pathname } = new Address(url);
          await Object.assign(doc.createElement("img"), { src: pathname }).decode();
        }),
      );
    return {
      decoded: settled.map(({ status }): boolean => status === "fulfilled"),
      items: JSON.parse(`[${json.join(",")}]`),
    };
  };

test.describe("構造化データ", { tag: "@pages" }, (): void => {
  test("どの言語のページも、その言語で書いた本人の情報と、このブラウザで読める画像を指す", async ({
    context,
  }): Promise<void> => {
    const paths = ["/ja/", "/en/"],
      reports = await Promise.all(
        paths.map(async (path): Promise<PageFound> => {
          const tab = await context.newPage();
          await tab.goto(path);
          return { found: await tab.evaluate(readStructuredData), path };
        }),
      );

    expect.soft(reports).toStrictEqual([
      {
        found: {
          decoded: [true],
          items: [
            pageOf({
              alternateName: "Kenta Yamada",
              description: "東京で AI を使ったデータ分析のサービスを作るソフトウェアエンジニア。",
              jobTitle: "ソフトウェアエンジニア",
              name: "山田健太",
              school: "トロント大学",
            }),
          ],
        },
        path: "/ja/",
      },
      {
        found: {
          decoded: [true],
          items: [
            pageOf({
              alternateName: "山田健太",
              description: "A software engineer in Tokyo building an AI data analysis service.",
              jobTitle: "Software Engineer",
              name: "Kenta Yamada",
              school: "University of Toronto",
            }),
          ],
        },
        path: "/en/",
      },
    ]);
  });
});

test.describe("記事の構造化データ", { tag: "@pages" }, (): void => {
  test("どの記事も、ページに出しているタイトル・日付・説明と、その言語の著者を書く", async ({
    context,
  }): Promise<void> => {
    const articles = authors.flatMap((author): Article[] => {
        const blog = `/${author.language}/blog/`;
        return pages
          .filter(({ path }): boolean => path.startsWith(blog) && path !== blog)
          .map(({ path }): Article => ({ author, path }));
      }),
      reports = await Promise.all(
        articles.map(async ({ author, path }): Promise<ArticleFound> => {
          const tab = await context.newPage();
          await tab.goto(path);
          return { author, path, shown: await tab.evaluate(readArticle) };
        }),
      );

    expect
      .soft(reports.map(({ path, shown: { items } }): ArticleItems => ({ items, path })))
      .toStrictEqual(
        reports.map((report): ArticleItems => ({ items: [articleOf(report)], path: report.path })),
      );
  });
});
