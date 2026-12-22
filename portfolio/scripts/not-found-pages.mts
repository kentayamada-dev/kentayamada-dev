import { rename } from "node:fs/promises";
import { URL } from "node:url";

interface Build {
  readonly dir: { readonly href: string };
  readonly pages: readonly { readonly pathname: string }[];
}

// Cloudflare は、存在しない URL に、いちばん近いディレクトリの 404.html を返す。
// Astro は、/404 と /500 のほかのページを <パス>/index.html に書き出すため、言語ごとの 404 のページを <言語>/404.html に移す
// https://github.com/cloudflare/cloudflare-docs/blob/39e21a52374c2196806edbebd12ccb8aa4985a87/src/content/docs/workers/static-assets/routing/static-site-generation.mdx?plain=1#L41 https://github.com/withastro/astro/blob/astro%407.4.14/packages/astro/src/core/build/common.ts#L82-L86
export const moveNotFoundPages = async ({ dir, pages }: Build): Promise<void> => {
  await Promise.all(
    pages
      .filter(({ pathname }): boolean => /^[^\/]+\/404\/$/v.test(pathname))
      .map(async ({ pathname }): Promise<void> => {
        const from = new URL(`${pathname}index.html`, dir.href),
          to = new URL(pathname.replace(/\/$/v, ".html"), dir.href);
        // 移すのは、Astro がこのビルドで書き出したページだけのため
        // oxlint-disable-next-line security/detect-non-literal-fs-filename
        await rename(from, to);
      }),
  );
};
