import { expect, test } from "@playwright/test";

interface Found {
  readonly decoded: readonly boolean[];
  readonly items: readonly unknown[];
}

interface PageFound {
  readonly found: Found;
  readonly path: string;
}

// ページが書く構造化データと、そのなかの画像をこのブラウザで読めるかを返す。<script> は Playwright の role を持たないため、ページのなかで読む。
// 画像は本番のドメインつきの URL で書くため、テストのサーバーからはパスで読む。読めない画像では decode() が拒否される。
// ページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
const readStructuredData = async (): Promise<Found> => {
  const { URL: Address, document: doc } = globalThis,
    images: string[] = [],
    items = [...doc.querySelectorAll<HTMLScriptElement>("script[type='application/ld+json']")].map(
      ({ text }): unknown =>
        JSON.parse(text, (key, value: unknown): unknown => {
          if (key === "image" && typeof value === "string") {
            images.push(new Address(value).pathname);
          }
          return value;
        }),
    ),
    decodings = await Promise.allSettled(
      images.map(async (path): Promise<void> => {
        await Object.assign(doc.createElement("img"), { src: path }).decode();
      }),
    );
  return {
    decoded: decodings.map(({ status }): boolean => status === "fulfilled"),
    items,
  };
};

test.describe("構造化データ", { tag: "@pages" }, (): void => {
  test("言語ごとのページは、その言語で書いた本人の情報と、このブラウザで読める画像を指す", async ({
    context,
  }): Promise<void> => {
    const paths = ["/ja/", "/en/"],
      found = await Promise.all(
        paths.map(async (path): Promise<PageFound> => {
          const tab = await context.newPage();
          await tab.goto(path);
          return { found: await tab.evaluate(readStructuredData), path };
        }),
      );

    // 画像のファイル名にはビルドごとに変わるハッシュが入るため、本番のドメインつきの URL であることだけを見る
    expect.soft(found).toStrictEqual([
      {
        found: {
          decoded: [true],
          items: [
            {
              "@context": "https://schema.org",
              "@type": "ProfilePage",
              mainEntity: {
                "@type": "Person",
                alternateName: ["Kenta Yamada"],
                alumniOf: { "@type": "CollegeOrUniversity", name: "トロント大学" },
                image: expect.stringMatching(/^https:\/\/kentayamada\.dev\/./v),
                jobTitle: "ソフトウェアエンジニア",
                knowsAbout: ["React", "Next.js", "TypeScript"],
                name: "山田健太",
                sameAs: [
                  "https://github.com/kentayamada-dev",
                  "https://marketplace.visualstudio.com/publishers/kentayamada",
                ],
              },
            },
          ],
        },
        path: "/ja/",
      },
      {
        found: {
          decoded: [true],
          items: [
            {
              "@context": "https://schema.org",
              "@type": "ProfilePage",
              mainEntity: {
                "@type": "Person",
                alternateName: ["山田健太"],
                alumniOf: { "@type": "CollegeOrUniversity", name: "University of Toronto" },
                image: expect.stringMatching(/^https:\/\/kentayamada\.dev\/./v),
                jobTitle: "Software Engineer",
                knowsAbout: ["React", "Next.js", "TypeScript"],
                name: "Kenta Yamada",
                sameAs: [
                  "https://github.com/kentayamada-dev",
                  "https://marketplace.visualstudio.com/publishers/kentayamada",
                ],
              },
            },
          ],
        },
        path: "/en/",
      },
    ]);
  });
});
