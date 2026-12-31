// 設定ファイルの astro.config.ts も読む定義を i18n.ts から分け、本番のコードの i18n.ts から読ませる。i18n.ts に戻すと、
// Knip の --strict（production のモード）は設定ファイルを検査から外すため、astro.config.ts だけが使う export として報告する
// 言語を足すときは、src/pages/ に言語の名前のディレクトリを作って index.astro・404.astro・blog/index.astro・projects/index.astro を置き、src/layouts/home.astro・src/layouts/blog.astro・src/layouts/projects.astro・src/layouts/error.astro・src/blog.ts・src/projects.ts・src/person.ts・src/components/structured-data.astro・src/components/header.astro・src/components/drawer-bar.astro・src/components/post-tree.astro・src/components/certifications.astro・src/components/timeline.astro・src/components/projects.astro・src/components/toc.astro・src/components/locale/menu.astro にその言語の文字を、menu.astro にはアイコンも足す。scripts/card.mts には、OG 画像に書く名前の大きさを足す。src/content/blog/ のすべての記事にも、その言語のファイルを足す
export type Locale = "en" | "ja";

export const defaultLocale: Locale = "ja",
  locales: readonly Locale[] = ["ja", "en"];
