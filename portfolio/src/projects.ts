import type { Locale } from "@/locales.ts";

// プロジェクトのページの URL のうち、言語の名前のあとに続く部分。変えるときは、src/pages/ のなかにある projects/ ディレクトリの名前もすべて合わせる
export const projectsPath = "projects",
  projectsTitle: Readonly<Record<Locale, string>> = { en: "Projects", ja: "プロジェクト" };
