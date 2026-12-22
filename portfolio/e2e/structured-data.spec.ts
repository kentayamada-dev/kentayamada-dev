import { expect, test } from "@playwright/test";

interface Wording {
  readonly alternateName: string;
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

// 言語で変わる文に、どの言語でも同じ項目を足して、ページが書くはずの構造化データを返す。
// 画像のファイル名にはビルドで決まるハッシュが入るため、本番のドメインつきの URL であることだけを見る
const pageOf = ({ alternateName, jobTitle, name, school }: Wording): Record<string, unknown> => ({
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    mainEntity: {
      "@type": "Person",
      alternateName: [alternateName],
      alumniOf: { "@type": "CollegeOrUniversity", name: school },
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
