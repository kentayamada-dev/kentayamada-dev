import type { CloudflareConfig } from "cf/config";
import { defineConfig } from "cf/config";

const config: CloudflareConfig = defineConfig({
  worker: {
    assets: {
      // 存在しない URL へのアクセスで Worker のリクエスト数を使わないよう、Worker を動かさずに 404 のページを返す
      // https://github.com/cloudflare/cloudflare-docs/blob/39e21a52374c2196806edbebd12ccb8aa4985a87/src/content/compatibility-flags/assets-navigation-prefers-asset-serving.md?plain=1#L14
      notFoundHandling: "404-page",
      // 書かないと、リクエストごとに描くページでも Worker が動かず、404 になる。そうしたページを足すときは、ここにパスも足す
      // https://github.com/cloudflare/cloudflare-docs/blob/39e21a52374c2196806edbebd12ccb8aa4985a87/src/content/docs/workers/static-assets/binding.mdx?plain=1#L96-L100
      runWorkerFirst: ["/"],
    },
    compatibilityDate: "2026-11-23",
    // 変えるときは、infra/portfolio/workers.tf の cloudflare_worker の name と、.github/workflows/portfolio-preview.yml の --worker も合わせる
    name: "portfolio",
    observability: {
      // 書かないと、デプロイのたびに無効にされるため
      // https://github.com/cloudflare/workers-sdk/blob/%40cloudflare/deploy-helpers%400.37.1/packages/deploy-helpers/src/deploy/deploy.ts#L662-L670
      enabled: true,
      // 書かないと、ダッシュボードで有効にしても、次のデプロイで無効にされる
      // https://github.com/cloudflare/cloudflare-docs/blob/1116c5724d9acf52d671cda17bab39d72b420d6e/src/content/docs/workers/observability/issues/index.mdx?plain=1#L84
      issues: { enabled: true },
    },
    // PR のプレビュー（cf previews deploy）を workers.dev の URL で開くため。本番のバージョンごとの URL（Version URLs）も、同じ設定で有効になる
    // https://github.com/cloudflare/workers-sdk/blob/%40cloudflare/config%401.3.1/packages/config/src/types.ts#L787-L793
    previewUrls: true,
    // 本番の URL を、Terraform で付けるドメインだけにする。書かないと、デプロイのたびに workers.dev の URL が有効になる
    // https://github.com/cloudflare/workers-sdk/blob/%40cloudflare/config%401.3.1/packages/config/src/types.ts#L779-L785
    workersDev: false,
  },
});

export default config;
