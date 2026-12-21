import type { Locale } from "@/locales.ts";

interface Person {
  readonly fullName: string;
  readonly jobTitle: string;
}

// 名前と職種を変えるときは、src/layouts/page.astro の description の文も合わせる
export const person: Readonly<Record<Locale, Person>> = {
    en: {
      fullName: "Kenta Yamada",
      jobTitle: "Software Engineer",
    },
    ja: {
      fullName: "山田健太",
      jobTitle: "ソフトウェアエンジニア",
    },
  },
  githubUrl = "https://github.com/kentayamada-dev",
  marketplaceUrl = "https://marketplace.visualstudio.com/publishers/kentayamada";
