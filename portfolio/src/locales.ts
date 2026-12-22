// 設定ファイルの astro.config.ts も読む定義を i18n.ts から分け、本番のコードの i18n.ts から読ませる。i18n.ts に戻すと、
// Knip の --strict（production のモード）は設定ファイルを検査から外すため、astro.config.ts だけが使う export として報告する
// 言語を足すときは、src/pages/ に言語の名前のディレクトリを作り、src/pages/404.astro・src/pages/500.astro・src/layouts/page.astro・src/person.ts・src/components/structured-data.astro・src/components/header.astro・src/components/home-link.astro・src/components/profile.astro・src/components/timeline.astro・src/components/locale/menu.astro にその言語の文字を、menu.astro にはアイコンも足す
export type Locale = "en" | "ja";

export const defaultLocale: Locale = "ja",
  locales: readonly Locale[] = ["ja", "en"];
