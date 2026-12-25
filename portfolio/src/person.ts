import type { Locale } from "@/locales.ts";

interface Person {
  readonly fullName: string;
  readonly jobTitle: string;
}

export const githubUrl = "https://github.com/kentayamada-dev",
  marketplaceUrl = "https://marketplace.visualstudio.com/publishers/kentayamada",
  // 名前と職種を変えるときは、src/layouts/home.astro・src/layouts/blog.astro・src/layouts/projects.astro の description の文と、src/components/structured-data.astro の説明も合わせる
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
