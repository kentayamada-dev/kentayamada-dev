import { glob } from "astro/loaders";
import type { ZodDate, ZodObject, ZodString } from "astro/zod";
import { date, object, string } from "astro/zod";
import { defineCollection } from "astro:content";

// 記事の先頭に書く項目。項目を変えるときは、docs/portfolio.md の例も合わせる
type PostSchema = ZodObject<{ date: ZodDate; description: ZodString; title: ZodString }>;

interface Collections {
  readonly blog: ReturnType<typeof defineCollection<PostSchema>>;
}

const schema: PostSchema = object({ date: date(), description: string(), title: string() });

export const collections: Collections = {
  blog: defineCollection({
    loader: glob({ base: "src/content/blog", pattern: "**/*.md" }),
    schema,
  }),
};
