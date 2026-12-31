import type { ImageMetadata } from "astro";

import type { Locale } from "@/locales.ts";

// 画像を置く場所を変えるときは、scripts/card-loader.mts も合わせる
const files = import.meta.glob<ImageMetadata>("/.astro/og/**/*.png", {
    eager: true,
    import: "default",
  }),
  // 画像がないまま公開しないよう、ビルドを止める。画像は記事を読み込むときに描き、開発サーバーを動かしているあいだに足した記事にはないため、開発サーバーでは止めない
  findImage = (path: string): ImageMetadata | undefined => {
    const image = files[`/${path}`];
    if (typeof image !== "object" && import.meta.env.PROD) {
      throw new TypeError(`OG 画像 ${path} がありません`);
    }
    return image;
  },
  // ページの OG 画像を返す。slug は記事の名前で、記事でないページでは空にする
  openGraphImage = (locale: Locale, slug: string): ImageMetadata | undefined => {
    if (slug === "") {
      return findImage(`.astro/og/${locale}.png`);
    }
    return findImage(`.astro/og/${slug}/${locale}.png`);
  };

export { openGraphImage };
