import type { Locale } from "@/locales.ts";

// ブログの URL のうち、言語の名前のあとに続く部分。変えるときは、src/pages/ のなかにある blog/ ディレクトリの名前もすべて合わせる
export const blogPath = "blog",
  blogTitle: Readonly<Record<Locale, string>> = { en: "Blog", ja: "ブログ" };
