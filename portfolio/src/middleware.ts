import type { MiddlewareHandler } from "astro";
import { getRelativeLocaleUrl } from "astro:i18n";
import { defineMiddleware } from "astro:middleware";

import { localeCookie, localeVary, pickLocale } from "@/i18n.ts";

// / は、言語を切り替えて選んだ言語があればその言語、なければブラウザの言語（Accept-Language）で、言語ごとのページへ移す
export const onRequest: MiddlewareHandler = defineMiddleware(
  (context, next): Promise<Response> | Response => {
    if (context.url.pathname !== "/") {
      return next();
    }
    const acceptLanguage = context.request.headers.get("accept-language") ?? "",
      { value: chosen } = context.cookies.get(localeCookie) ?? { value: "" },
      moved = context.redirect(getRelativeLocaleUrl(pickLocale([chosen], acceptLanguage)));
    moved.headers.set("Vary", localeVary);
    return moved;
  },
);
