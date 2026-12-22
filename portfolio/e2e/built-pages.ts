import { globSync } from "node:fs";

export interface BuiltPage {
  readonly path: string;
  readonly screenshot: readonly string[];
}

// ページを足してもテストを書き忘れないよう、ビルドしたすべてのページを検査する。
// テストを集めるのは webServer を起動する前なので、dist はテストより前にビルドしておく。test:e2e のスクリプトを変えるときは、この順を保つ
// https://github.com/microsoft/playwright/blob/v1.65.1/packages/playwright/src/runner/testRunner.ts#L444-L450
// アダプターを使うと、ビルド時に作るページは dist/client/ に出る。場所を変えるときは、lighthouserc.yaml の staticDistDir も合わせる
// https://github.com/withastro/astro/blob/astro%407.4.13/packages/astro/src/types/public/config.ts#L1347-L1370
export const pages: readonly BuiltPage[] = globSync("**/*.html", { cwd: "dist/client" }).map(
    (file): BuiltPage => ({
      // Cloudflare は /500.html を /500 へ、/ja/index.html を /ja/ へ移すため、移した先のパスにする
      // https://github.com/cloudflare/cloudflare-docs/blob/39e21a52374c2196806edbebd12ccb8aa4985a87/src/content/docs/workers/static-assets/routing/advanced/html-handling.mdx?plain=1#L49-L58
      path: `/${file}`.replace(/(?:(?<=\/)index)?\.html$/v, ""),
      screenshot: file.replace(/\.html$/v, ".png").split("/"),
    }),
  ),
  // 404 のページはビルドで作らず、存在しない URL を開いたときに描くため、ビルドしたページに足して検査する
  pagesWithNotFound: readonly BuiltPage[] = [
    ...pages,
    { path: "/ja/no-such-page", screenshot: ["404.png"] },
  ],
  // 検索に載せるページ。500 のページは、エラーになった URL の応答として返すもので、自身の URL を検索に載せないため、サイトマップにも載せず、正規の URL も書かない
  searchablePages: readonly BuiltPage[] = pages.filter(({ path }): boolean => path !== "/500");
