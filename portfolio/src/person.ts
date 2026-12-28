import type { Locale } from "@/locales.ts";

interface Person {
  readonly fullName: string;
  readonly jobTitle: string;
  readonly school: string;
}

export const githubUrl = "https://github.com/kentayamada-dev",
  marketplaceUrl = "https://marketplace.visualstudio.com/publishers/kentayamada",
  person: Readonly<Record<Locale, Person>> = {
    en: {
      fullName: "Kenta Yamada",
      jobTitle: "Software Engineer",
      school: "University of Toronto",
    },
    ja: {
      fullName: "山田健太",
      jobTitle: "ソフトウェアエンジニア",
      school: "トロント大学",
    },
  },
  // 英語の文のなかで使う職種。AI のように大文字で書く語や、前に付く a が an になる語を職種に入れるときは、使う文も見直す
  sentenceJobTitle: string = person.en.jobTitle.toLowerCase(),
  technologies: readonly string[] = ["React", "Next.js", "TypeScript"],
  // 文のなかに並べて書く形
  technologyLists: Readonly<Record<Locale, string>> = {
    en: new Intl.ListFormat("en").format(technologies),
    ja: technologies.join("・"),
  };
