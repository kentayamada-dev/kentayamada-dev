import { glob } from "astro/loaders";
import type { ZodDate, ZodObject, ZodOptional, ZodString } from "astro/zod";
import { date, object, string } from "astro/zod";
import { defineCollection } from "astro:content";

// 記事の先頭に書く項目。項目を変えるときは、docs/portfolio.md の例も合わせる
type PostSchema = ZodObject<{
  date: ZodDate;
  description: ZodString;
  title: ZodString;
  updated: ZodOptional<ZodDate>;
}>;

interface Collections {
  readonly blog: ReturnType<typeof defineCollection<PostSchema>>;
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
};
