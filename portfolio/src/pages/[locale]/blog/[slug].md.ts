import type { APIRoute, GetStaticPaths } from "astro";

import type { Post } from "@/posts.ts";
import { postPaths } from "@/posts.ts";

interface Props {
  readonly post: Readonly<Pick<Post, "source">>;
}

interface MarkdownContext {
  readonly props: Props;
}

export const GET: APIRoute<Props> = (context: MarkdownContext): Response =>
    new Response(context.props.post.source),
  getStaticPaths: GetStaticPaths = postPaths;
