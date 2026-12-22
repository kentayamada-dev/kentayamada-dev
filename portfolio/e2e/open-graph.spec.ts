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

// ページが書く OG のタグを、<meta> の並びに左右されないよう名前の順に返し、指す画像をこのブラウザで読んだ大きさも返す。<meta> は Playwright の role を持たないため、ページのなかで読む。
// 画像は本番のドメインつきの URL で書くため、テストのサーバーからはパスで読む。読めない画像では decode() が拒否される。
// ページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
const readOpenGraph = async (): Promise<OpenGraph> => {
  const { URL: Address, document: doc } = globalThis,
    elements = doc.querySelectorAll<HTMLMetaElement>(
      "meta[property^='og:'], meta[name^='twitter:']",
    ),
    tags = [...elements].map((element): Tag => [
      element.getAttribute("property") ?? element.name,
      element.content,
    ]),
    { "og:image": url = "" } = Object.fromEntries(tags),
    image = Object.assign(doc.createElement("img"), { src: new Address(url).pathname });
  await image.decode();
  return {
    size: `${String(image.naturalWidth)}x${String(image.naturalHeight)}`,
    tags: tags.toSorted(([left], [right]): number => left.localeCompare(right)),
  };
};

// 画像のファイル名にはビルドで決まるハッシュが入るため、本番のドメインつきの、その言語の画像の URL であることだけを見る
test.describe("OG のタグ", { tag: "@pages" }, (): void => {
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
      {
        openGraph: {
          size: "1200x630",
          tags: [
            [
              "og:description",
              "ソフトウェアエンジニア山田健太のポートフォリオ。トロント大学でコンピュータサイエンスを専攻し、北米の不動産テック企業で React・Next.js・TypeScript を使ったアプリを開発。",
            ],
            [
              "og:image",
              expect.stringMatching(/^https:\/\/kentayamada\.dev\/_astro\/ja\.[^.]+\.png$/v),
            ],
            ["og:image:alt", "山田健太 | ソフトウェアエンジニア"],
            ["og:image:height", "630"],
            ["og:image:width", "1200"],
            ["og:title", "山田健太 | ソフトウェアエンジニア"],
            ["og:type", "website"],
            ["og:url", "https://kentayamada.dev/ja/"],
            ["twitter:card", "summary_large_image"],
          ],
        },
        path: "/ja/",
      },
      {
        openGraph: {
          size: "1200x630",
          tags: [
            [
              "og:description",
              "Portfolio of Kenta Yamada, a software engineer. Studied computer science at the University of Toronto and built apps with React, Next.js, and TypeScript at a North American proptech company.",
            ],
            [
              "og:image",
              expect.stringMatching(/^https:\/\/kentayamada\.dev\/_astro\/en\.[^.]+\.png$/v),
            ],
            ["og:image:alt", "Kenta Yamada | Software Engineer"],
            ["og:image:height", "630"],
            ["og:image:width", "1200"],
            ["og:title", "Kenta Yamada | Software Engineer"],
            ["og:type", "website"],
            ["og:url", "https://kentayamada.dev/en/"],
            ["twitter:card", "summary_large_image"],
          ],
        },
        path: "/en/",
      },
    ]);
  });
});
