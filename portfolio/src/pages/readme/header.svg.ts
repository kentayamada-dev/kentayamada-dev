import type { APIRoute } from "astro";

import { readmeHeader } from "@/readme-header.ts";
import { tokyoConditions } from "@/tokyo-weather.ts";

// Astro が読む prerender を別の export にするため、export を 1 つにまとめられない
// oxlint-disable-next-line import/group-exports
export const GET: APIRoute = async (): Promise<Response> => {
  const at = Date.now();
  return new Response(readmeHeader(at, await tokyoConditions(at)), {
    headers: {
      // README の画像は GitHub のプロキシ（Camo）を通して配信され、更新が反映されないときは Cache-Control に no-cache を返すよう案内されているため
      // https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/about-anonymized-urls
      "Cache-Control": "no-cache",
      "Content-Type": "image/svg+xml; charset=utf-8",
    },
  });
};

// 日本時間の時刻と天気予報で描き分けるため、ビルド時には作らず、リクエストごとに描く。
// Astro は行の頭にある export const prerender = false の形しか読まないため、ほかの宣言や export とまとめない
// https://github.com/withastro/astro/blob/astro%407.4.13/packages/astro/src/core/routing/prerender.ts#L7
// oxlint-disable-next-line eslint/one-var, import/group-exports
export const prerender = false;
