import type { MiddlewareHandler } from "astro";
import { getRelativeLocaleUrl } from "astro:i18n";
import { defineMiddleware } from "astro:middleware";

import { localeCookie, matchLocale } from "@/i18n.ts";
import { locales } from "@/locales.ts";

// / は、言語を切り替えて選んだ言語があればその言語、なければブラウザの言語（Accept-Language）で、言語ごとのページへ移す
export const onRequest: MiddlewareHandler = defineMiddleware(
  (context, next): Promise<Response> | Response => {
    if (context.url.pathname !== "/") {
      return next();
    }
    const acceptLanguage = context.request.headers.get("accept-language") ?? "",
      { value: chosen } = context.cookies.get(localeCookie) ?? { value: "" },
      locale =
        locales.find((supported): boolean => supported === chosen) ?? matchLocale(acceptLanguage),
      moved = context.redirect(getRelativeLocaleUrl(locale));
    // 移す先は Cookie とブラウザの言語で変わるため、キャッシュにそれぞれの値ごとに分けて残させる
    moved.headers.set("Vary", "Accept-Language, Cookie");
    return moved;
  },
);
