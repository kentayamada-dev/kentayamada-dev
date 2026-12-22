import { expect, test } from "@playwright/test";

type Tag = readonly [name: string, content: string];

interface OpenGraph {
  readonly size: string;
  readonly tags: readonly Tag[];
}

interface PageOpenGraph {
  readonly openGraph: OpenGraph;
  readonly path: string;
}

interface Wording {
  readonly description: string;
  readonly image: unknown;
  readonly path: string;
  readonly title: string;
  readonly url: string;
}

// 言語で変わる値に、どの言語でも同じタグを足して、ページが書くはずの OG のタグを返す
const pageOf = ({ description, image, path, title, url }: Wording): Record<string, unknown> => ({
    openGraph: {
      size: "1200x630",
      tags: [
        ["og:description", description],
        ["og:image", image],
        ["og:image:alt", title],
        ["og:image:height", "630"],
        ["og:image:width", "1200"],
        ["og:title", title],
        ["og:type", "website"],
        ["og:url", url],
        ["twitter:card", "summary_large_image"],
      ],
    },
    path,
  }),
  // ページが書く OG のタグを、<meta> の並びに左右されないよう名前の順に返し、指す画像をこのブラウザで読んだ大きさも返す。<meta> は Playwright の role を持たないため、ページのなかで読む。
  // 画像は本番のドメインつきの URL で書くため、テストのサーバーからはパスで読む。読めない画像では decode() が拒否される。
  // ページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
  readOpenGraph = async (): Promise<OpenGraph> => {
    const { URL: Address, document: doc } = globalThis,
      elements = doc.querySelectorAll<HTMLMetaElement>(
        "meta[property^='og:'], meta[name^='twitter:']",
      ),
      found = [...elements].map((element): Tag => [
        // DOM の getAttribute() は Promise を返さないが、この規則は Locator の getAttribute() と名前だけで見分けずに報告するため
        // https://github.com/mskelton/eslint-plugin-playwright/blob/v2.12.2/src/rules/missing-playwright-await.ts#L109 https://github.com/mskelton/eslint-plugin-playwright/blob/v2.12.2/src/rules/missing-playwright-await.ts#L390-L404
        // oxlint-disable-next-line playwright/missing-playwright-await
        element.getAttribute("property") ?? element.name,
        element.content,
      ]),
      { "og:image": url = "" } = Object.fromEntries(found),
      image = Object.assign(doc.createElement("img"), { src: new Address(url).pathname });
    await image.decode();
    return {
      size: `${String(image.naturalWidth)}x${String(image.naturalHeight)}`,
      tags: found.toSorted(([left], [right]): number => left.localeCompare(right)),
    };
  };

// 画像のファイル名にはビルドで決まるハッシュが入るため、本番のドメインつきの、その言語の画像の URL であることだけを見る
test.describe("ページの OG のタグ", { tag: "@pages" }, (): void => {
  test("どの言語のページも、その言語の文と、このブラウザで読める画像を指す", async ({
    context,
  }): Promise<void> => {
    const paths = ["/ja/", "/en/"],
      reports = await Promise.all(
        paths.map(async (path): Promise<PageOpenGraph> => {
          const tab = await context.newPage();
          await tab.goto(path);
          return { openGraph: await tab.evaluate(readOpenGraph), path };
        }),
      );

    expect.soft(reports).toStrictEqual([
      pageOf({
        description:
          "ソフトウェアエンジニア山田健太のポートフォリオ。トロント大学でコンピュータサイエンスを専攻し、北米の不動産テック企業で React・Next.js・TypeScript を使ったアプリを開発。",
        image: expect.stringMatching(/^https:\/\/kentayamada\.dev\/_astro\/ja\.[^.]+\.png$/v),
        path: "/ja/",
        title: "山田健太 | ソフトウェアエンジニア",
        url: "https://kentayamada.dev/ja/",
      }),
      pageOf({
        description:
          "Portfolio of Kenta Yamada, a software engineer. Studied computer science at the University of Toronto and built apps with React, Next.js, and TypeScript at a North American proptech company.",
        image: expect.stringMatching(/^https:\/\/kentayamada\.dev\/_astro\/en\.[^.]+\.png$/v),
        path: "/en/",
        title: "Kenta Yamada | Software Engineer",
        url: "https://kentayamada.dev/en/",
      }),
    ]);
  });
});
