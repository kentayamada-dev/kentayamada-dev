// ビルドの設定（astro.config.ts）と、ページの両方で使う名前。
// フォントの変数は、Tailwind の font-sans と既定のフォントが読む名前にする。Tailwind の値は @layer に入り、@layer の外に書かれる Font の値が優先される
// https://github.com/tailwindlabs/tailwindcss/blob/v4.3.5/packages/tailwindcss/index.css https://github.com/withastro/astro/blob/astro%407.5.1/packages/astro/src/assets/fonts/infra/minifiable-css-renderer.ts
export const fontVariable = "--font-other",
  sitemapBase = "sitemap";
