import type { Locale } from "@/locales.ts";

interface Person {
  readonly fullName: string;
  readonly jobTitle: string;
}

export const githubUrl = "https://github.com/kentayamada-dev",
  marketplaceUrl = "https://marketplace.visualstudio.com/publishers/kentayamada",
  // 名前と職種を変えるときは、src/layouts/home.astro と src/layouts/blog.astro の description の文も合わせる
  person: Readonly<Record<Locale, Person>> = {
    en: {
      fullName: "Kenta Yamada",
      jobTitle: "Software Engineer",
    },
    ja: {
      fullName: "山田健太",
      jobTitle: "ソフトウェアエンジニア",
    },
  };
