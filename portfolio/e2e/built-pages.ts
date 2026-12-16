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
    path: `/${file}`.replace(/\/index\.html$/v, "/"),
    screenshot: file.replace(/\.html$/v, ".png").split("/"),
  }),
);
