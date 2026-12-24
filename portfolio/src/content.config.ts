import { glob } from "astro/loaders";
import type { ZodDate, ZodNumber, ZodObject, ZodOptional, ZodString } from "astro/zod";
import { date, number, object, string } from "astro/zod";
import { defineCollection } from "astro:content";

import { requestPins } from "../scripts/pins.mts";

// 記事の先頭に書く項目。項目を変えるときは、docs/portfolio.md の例も合わせる
type PostSchema = ZodObject<{
  date: ZodDate;
  description: ZodString;
  title: ZodString;
  updated: ZodOptional<ZodDate>;
}>;

type PinSchema = ZodObject<{
  description: ZodString;
  forks: ZodNumber;
  language: ZodString;
  languageColor: ZodString;
  name: ZodString;
  position: ZodNumber;
  stars: ZodNumber;
  url: ZodString;
}>;

interface Collections {
  readonly blog: ReturnType<typeof defineCollection<PostSchema>>;
  readonly pins: ReturnType<typeof defineCollection<PinSchema>>;
}

export const collections: Collections = {
  blog: defineCollection({
    loader: glob({ base: "src/content/blog", pattern: "**/*.md" }),
    schema: object({
      date: date(),
      description: string(),
      title: string(),
      updated: date().optional(),
    }),
  }),
  // ページは workerd のなかで作られ、ビルドの環境変数を読めないため、Node.js で動くローダーで取得する
  // https://github.com/withastro/astro/blob/%40astrojs/cloudflare%4014.4.10/packages/integrations/cloudflare/src/index.ts#L113-L119
  pins: defineCollection({
    loader: requestPins,
    schema: object({
      description: string(),
      forks: number(),
      language: string(),
      languageColor: string(),
      name: string(),
      position: number(),
      stars: number(),
      url: string(),
    }),
  }),
};
