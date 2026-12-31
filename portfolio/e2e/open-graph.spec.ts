import type { BrowserContext } from "@playwright/test";
import { expect, test } from "@playwright/test";

import { searchablePages } from "./built-pages.ts";

type Tag = readonly [name: string, content: string];

interface OpenGraph {
  readonly size: string;
  readonly tags: readonly Tag[];
}

interface Found extends OpenGraph {
  readonly descriptions: readonly string[];
  readonly title: string;
}

// 言語ごとの、記事でないページで使う共通の画像に描いた文字と、画像の URL が満たす条件
interface Site {
  readonly alt: string;
  readonly image: unknown;
  readonly language: string;
}

interface SitePage {
  readonly path: string;
  readonly site: Site;
}

interface PageFound extends SitePage {
  readonly found: Found;
}

interface PageOpenGraph {
  readonly openGraph: unknown;
  readonly path: string;
}

interface Subject {
  readonly alt: string;
  readonly type: string;
}

const isPost = (path: string): boolean => /^\/[^\/]+\/blog\/./v.test(path),
  // ページが書く OG のタグを、<meta> の並びに左右されないよう名前の順に返し、指す画像をこのブラウザで読んだ大きさと、検索結果に出る title と description も返す。<meta> は Playwright の role を持たないため、ページのなかで読む。
  // 画像は本番のドメインつきの URL で書くため、テストのサーバーからはパスで読む。読めない画像では decode() が拒否される。
  // ページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
  readOpenGraph = async (): Promise<Found> => {
    const { URL: Address, document: doc } = globalThis,
      elements = doc.querySelectorAll<HTMLMetaElement>(
        "meta[property^='og:'], meta[name^='twitter:']",
      ),
      tags = [...elements].map((element): Tag => [
        // DOM の getAttribute() は Promise を返さないが、この規則は Locator の getAttribute() と名前だけで見分けずに報告するため
        // https://github.com/mskelton/eslint-plugin-playwright/blob/v2.12.2/src/rules/missing-playwright-await.ts#L109 https://github.com/mskelton/eslint-plugin-playwright/blob/v2.12.2/src/rules/missing-playwright-await.ts#L390-L404
        // oxlint-disable-next-line playwright/missing-playwright-await
        element.getAttribute("property") ?? element.name,
        element.content,
      ]),
      { "og:image": url = "" } = Object.fromEntries(tags),
      thumbnail = Object.assign(doc.createElement("img"), { src: new Address(url).pathname });
    await thumbnail.decode();
    return {
      descriptions: [...doc.querySelectorAll<HTMLMetaElement>("meta[name=description]")].map(
        ({ content }): string => content,
      ),
      size: `${String(thumbnail.naturalWidth)}x${String(thumbnail.naturalHeight)}`,
      tags: tags.toSorted(([left], [right]): number => left.localeCompare(right)),
      title: doc.title,
    };
  },
  // 画像のファイル名にはビルドで決まるハッシュが入るため、本番のドメインつきの、その言語の画像の URL であることだけを見る
  sites: readonly Site[] = [
    {
      alt: "山田健太 | ソフトウェアエンジニア",
      image: expect.stringMatching(/^https:\/\/kentayamada\.dev\/_astro\/ja\.[^.]+\.png$/v),
      language: "ja",
    },
    {
      alt: "Kenta Yamada | Software Engineer",
      image: expect.stringMatching(/^https:\/\/kentayamada\.dev\/_astro\/en\.[^.]+\.png$/v),
      language: "en",
    },
  ],
  subjectOf = ({ found, path, site }: PageFound): Subject => {
    if (isPost(path)) {
      return { alt: found.title, type: "article" };
    }
    return { alt: site.alt, type: "website" };
  },
  // 記事の名前や文をテストに書かずに済むよう、ページの title と description から、ページが書くはずの OG のタグを返す
  tagsOf = (report: PageFound): PageOpenGraph => {
    const { found, path, site } = report,
      {
        descriptions: [description],
        title,
      } = found,
      { alt, type } = subjectOf(report);
    return {
      openGraph: {
        size: "1200x630",
        tags: [
          ["og:description", description],
          ["og:image", site.image],
          ["og:image:alt", alt],
          ["og:image:height", "630"],
          ["og:image:width", "1200"],
          ["og:title", title],
          ["og:type", type],
          ["og:url", `https://kentayamada.dev${path}`],
          ["twitter:card", "summary_large_image"],
        ],
      },
      path,
    };
  },
  visitPages = async (context: Readonly<Pick<BrowserContext, "newPage">>): Promise<PageFound[]> => {
    const entries = sites.flatMap((site): SitePage[] =>
        searchablePages
          .filter(({ path }): boolean => path.startsWith(`/${site.language}/`))
          .map(({ path }): SitePage => ({ path, site })),
      ),
      reports = await Promise.all(
        entries.map(async ({ path, site }): Promise<PageFound> => {
          const tab = await context.newPage();
          await tab.goto(path);
          return { found: await tab.evaluate(readOpenGraph), path, site };
        }),
      );
    return reports;
  };

test.describe("ページの OG のタグ", { tag: "@pages" }, (): void => {
  test("エラーのページを除くどのページも、ページの title と description と、このブラウザで読めるその言語の画像を書く", async ({
    context,
  }): Promise<void> => {
    const reports = await visitPages(context);

    expect
      .soft(
        reports.map(({ found: { size, tags }, path }): PageOpenGraph => ({
          openGraph: { size, tags },
          path,
        })),
      )
      .toStrictEqual(reports.map((report): PageOpenGraph => tagsOf(report)));
  });

  // 記事でないページは言語ごとに 1 つの画像を使い、記事はそれぞれ別の画像を使うため、画像の数は、言語と記事の数の合計になる
  test("どの記事も、ほかのページと違う画像を指す", async ({ context }): Promise<void> => {
    const found = await visitPages(context),
      images = found.flatMap(({ found: { tags } }): string[] =>
        tags.filter(([name]): boolean => name === "og:image").map(([, content]): string => content),
      ),
      posts = found.filter(({ path }): boolean => isPost(path));

    expect.soft([...new Set(images)]).toHaveLength(posts.length + sites.length);
  });
});
