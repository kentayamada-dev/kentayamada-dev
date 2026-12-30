import cloudflare from "@astrojs/cloudflare";
import { satteri, satteriHeadingIdsPlugin } from "@astrojs/markdown-satteri";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import type { AstroUserConfig } from "astro";
import { defineConfig, fontProviders } from "astro/config";

import { browsersIn } from "./scripts/browser-range.mts";
import { notoSansJpVariants } from "./scripts/font-variants.mts";
import { withHeadingLinks } from "./scripts/heading-links.mts";
import { siteTexts } from "./scripts/site-texts.mts";
import { fontVariable } from "./src/font.ts";
import type { Locale } from "./src/locales.ts";
import { defaultLocale, locales } from "./src/locales.ts";

type Config = AstroUserConfig<Locale[], never, [ReturnType<typeof fontProviders.local>]>;

// 配信する Noto Sans JP の太さ。本文は 400、font-semibold は 600。ほかの太さのクラスを使うときは、ここにも足す
const bodyFontWeight = 400,
  boldFontWeight = 600,
  // 範囲は .browserslistrc から読む。ブラウザごとに最も古い版を選ぶのは Vite に任せる
  // https://github.com/vitejs/vite/blob/v8.3.8/packages/vite/src/node/plugins/css.ts#L3670-L3691
  browserTargets: string[] = browsersIn([
    // ブラウザ名を、Vite の cssTarget が受け付ける名前に読み替える。受け付けないブラウザ（Samsung Internet など）を渡すとビルドが止まるので除く
    // https://github.com/vitejs/vite/blob/v8.3.8/packages/vite/src/node/plugins/css.ts#L3584-L3598
    ["chrome", "chrome"],
    ["edge", "edge"],
    ["firefox", "firefox"],
    ["ie", "ie"],
    ["ios_saf", "ios"],
    ["opera", "opera"],
    ["safari", "safari"],
  ]).map(({ browser, version }): string => `${browser}${version}`),
  config: Config = defineConfig({
    // / だけをリクエストごとに描き、選んだ言語かブラウザの言語で振り分けるため
    adapter: cloudflare({
      // 既定の cloudflare-binding が使う Cloudflare Images の binding を使わずに、ビルド時に作るページの画像を、ビルドのときに手元で変換させる。
      // リクエストごとに描くページの画像は変換しないため、そこに画像を置くときは見直す
      // https://github.com/withastro/docs/blob/565bb9f56404e331deebb6d66594ebb43902cadc/src/content/docs/en/guides/integrations-guide/cloudflare.mdx?plain=1#L116-L128
      imageService: "compile",
    }),
    build: {
      // 既定の directory では、言語ごとの 404 のページが <言語>/404/index.html になり、404.html という名前だけを探す Cloudflare に使われないため。
      // ページを足すときは <名前>/index.astro に置く。<名前>.astro に置くと、サイトマップの URL と実際の URL が食い違う
      // https://github.com/cloudflare/cloudflare-docs/blob/39e21a52374c2196806edbebd12ccb8aa4985a87/src/content/docs/workers/static-assets/routing/static-site-generation.mdx?plain=1#L41 https://github.com/withastro/astro/blob/astro%407.4.14/packages/astro/src/core/build/common.ts#L81-L100
      format: "preserve",
    },
    // OS とブラウザごとに選ばれる日本語のフォントが違い、文字の幅も変わるため、どの環境でもサイトから配信する Noto Sans JP で描く。
    // ファイルは、ビルドで外部に取りに行かないよう、インストールした @fontsource/noto-sans-jp から local のプロバイダーで読む。
    // Fonts API の npm のプロバイダーは、remote: false にすると Astro が file:// の URL を読めずにビルドが止まり、既定では jsDelivr から取るため使わない
    // https://github.com/unjs/unifont/blob/v1.0.3/src/providers/npm.ts https://github.com/withastro/astro/blob/astro%407.4.13/packages/astro/src/assets/fonts/infra/cached-font-fetcher.ts#L38-L41
    fonts: [
      {
        cssVariable: fontVariable,
        name: "Noto Sans JP",
        // Astro は代わりの Arial の size-adjust を Noto Sans JP の 1 つのファイルで測った文字の幅から決め、ここでは 197% になる。
        // 読み込むまで文字が約 2 倍で描かれ、横にはみ出すため、拡大しない sans-serif で描かせる
        // https://github.com/withastro/astro/blob/astro%407.4.14/packages/astro/src/assets/fonts/core/collect-component-data.ts#L47-L63 https://github.com/withastro/astro/blob/astro%407.4.14/packages/astro/src/assets/fonts/core/optimize-fallbacks.ts#L145 https://github.com/withastro/astro/blob/astro%407.4.14/packages/astro/src/assets/fonts/infra/capsize-font-metrics-resolver.ts#L50-L51 https://github.com/withastro/astro/blob/astro%407.4.14/packages/astro/src/assets/fonts/infra/capsize-font-metrics-resolver.ts#L72-L78
        optimizedFallbacks: false,
        options: { variants: notoSansJpVariants([bodyFontWeight, boldFontWeight], siteTexts) },
        provider: fontProviders.local(),
      },
    ],
    i18n: {
      defaultLocale,
      locales: [...locales],
      routing: {
        prefixDefaultLocale: true,
      },
    },
    integrations: [
      sitemap({
        // リクエストごとに描く / も、パスが決まったページとして載るため、外す。/ は言語のページへ移すだけで、載せる中身がない
        // https://github.com/withastro/astro/blob/%40astrojs/sitemap%403.7.7/packages/integrations/sitemap/src/index.ts#L135 https://github.com/withastro/astro/blob/%40astrojs/sitemap%403.7.7/packages/integrations/sitemap/src/index.ts#L158
        // 言語ごとの 404 のページも、/404 と違って自動では外れないため、外す
        // https://github.com/withastro/astro/blob/%40astrojs/sitemap%403.7.7/packages/integrations/sitemap/src/index.ts#L65-L70 https://github.com/withastro/astro/blob/%40astrojs/sitemap%403.7.7/packages/integrations/sitemap/src/index.ts#L120
        filter: (page): boolean => !/^\/$|\/404\/$/v.test(new URL(page).pathname),
      }),
    ],
    markdown: {
      // Astro が見出しに id を付けるのは、ここに並べたプラグインより後なので、id を使う withHeadingLinks の前に、同じプラグインを並べる
      // https://github.com/withastro/astro/blob/%40astrojs/markdown-satteri%400.5.1/packages/markdown/satteri/src/satteri-processor.ts#L377-L383
      processor: satteri({ hastPlugins: [satteriHeadingIdsPlugin(), withHeadingLinks] }),
      // 既定の github-dark は、コメントなどの文字の色が薄く、アクセシビリティの検査が求めるコントラスト（7:1）に届かないため
      // https://github.com/withastro/astro/blob/astro%407.4.14/packages/internal-helpers/src/markdown.ts#L195
      shikiConfig: { theme: "github-dark-high-contrast" },
    },
    // 既定の warn では、2 つのルートが同じ URL のページを作っても警告だけでビルドが通り、片方が黙って使われなくなるため
    // https://github.com/withastro/astro/blob/astro%407.4.13/packages/astro/src/core/config/schemas/defaults.ts#L55
    prerenderConflictBehavior: "error",
    server: {
      // 既定の localhost はコンテナ内で ::1 に解決されるが、VS Code のポート転送は IPv6 に対応せず届かないため、IPv4 で待ち受ける
      // https://github.com/vitejs/vite/blob/v8.3.8/docs/guide/troubleshooting.md#dev-containers--vs-code-port-forwarding
      host: "127.0.0.1",
    },
    // セッションを使わないため、Cloudflare のアダプターに KV の binding を作らせない
    // https://github.com/withastro/docs/blob/565bb9f56404e331deebb6d66594ebb43902cadc/src/content/docs/en/guides/integrations-guide/cloudflare.mdx?plain=1#L376
    session: false,
    // 変えるときは、infra/portfolio の terraform.tfvars の hostname と、.github/workflows/portfolio-deploy.yml の environment の url も合わせる
    site: "https://kentayamada.dev",
    // 既定の ignore では、build.format が preserve のとき、hreflang とサイトマップの URL の末尾にスラッシュが付かず、Cloudflare が 307 で移す前の URL を指すため
    // https://github.com/withastro/astro/blob/astro%407.4.14/packages/astro/src/core/build/util.ts#L29-L35
    trailingSlash: "always",
    vite: {
      build: {
        // 既定の cssTarget は build.target と同じで、Astro はクライアント向けの target を esnext に固定するため、指定しないと CSS の縮小がプレフィックスも、oklch() を読めないブラウザ向けの色の代わりの値も足さない。
        // Tailwind も自分でプレフィックスを足すが、対象のブラウザが固定なので、範囲に足りない分はここで足させる
        // https://github.com/vitejs/vite/blob/v8.3.8/docs/config/build-options.md?plain=1#L119-L126
        // https://github.com/withastro/astro/blob/astro%407.4.13/packages/astro/src/core/build/vite-build-config.ts#L205
        cssTarget: browserTargets,
      },
      plugins: [tailwindcss()],
    },
  });

export default config;
