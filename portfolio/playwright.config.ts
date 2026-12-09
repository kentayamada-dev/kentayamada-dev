import type { PlaywrightTestConfig } from "@playwright/test";
import { defineConfig, devices } from "@playwright/test";

const address = "127.0.0.1",
  appPort = "4321",
  baseURL = `https://${address}:${appPort}`,
  config: PlaywrightTestConfig = defineConfig({
    // 再試行を設定しても、再試行で通ったテスト（flaky）を成功として扱わせないため
    // https://github.com/microsoft/playwright/blob/v1.65.1/docs/src/test-api/class-testconfig.md?plain=1#L113-L117 https://github.com/microsoft/playwright/blob/v1.65.1/docs/src/test-retries-js.md?plain=1#L83
    failOnFlakyTests: true,
    // テストに test.only が残ると、ほかのテストを動かさないまま通るため
    // https://github.com/microsoft/playwright/blob/v1.65.1/docs/src/test-api/class-testconfig.md?plain=1#L131-L135
    forbidOnly: true,
    projects: [
      { name: "chromium", use: devices["Desktop Chrome"] },
      { name: "firefox", use: devices["Desktop Firefox"] },
      { name: "webkit", use: devices["Desktop Safari"] },
      // Playwright の端末の定義に Firefox のスマートフォンはないため、Android の Chrome と iOS の Safari だけをまねる
      // https://github.com/microsoft/playwright/blob/v1.65.1/packages/isomorphic/deviceDescriptorsSource.json
      { name: "mobile-chrome", use: devices["Pixel 10"] },
      { name: "mobile-safari", use: devices["iPhone 17"] },
    ],
    // CI で失敗したときに差分の画像を見られるよう、HTML のレポートも書き出す。
    // コンテナのなかで開いてもホストのブラウザからは届かず、閉じるまでテストが終わらないため、開かせない
    // https://github.com/microsoft/playwright/blob/v1.65.1/packages/playwright/src/reporters/html.ts#L173-L177
    reporter: [["list"], ["html", { open: "never" }]],
    // ブラウザどうしの見た目を比べるため、画像の名前にプロジェクト名を入れず、どのプロジェクトも同じ画像と比べる。
    // 画像はリポジトリに置かず、package.json の test:visual がその場で撮る。場所を変えるときは、.gitignore も合わせる
    snapshotPathTemplate: "{testDir}/__screenshots__/{arg}{ext}",
    testDir: "e2e",
    use: {
      baseURL,
      // ブラウザは compose.yaml の playwright のサービスで動かすため、そこにつなぐ。
      // テストを動かすコンテナのループバックで待ち受ける wrangler dev に、ブラウザから届くようにする
      // https://github.com/microsoft/playwright/blob/v1.65.1/docs/src/api/class-browsertype.md?plain=1#L124-L138
      connectOptions: {
        exposeNetwork: "<loopback>",
        // つなぐ先の compose.yaml の playwright のサービス名か SERVER_PORT を変えるときは、ここも合わせる
        wsEndpoint: "ws://playwright:3000/",
      },
      // wrangler dev は、Miniflare に組み込まれた自己署名の証明書で https を受けるため。request のフィクスチャにも効く
      // https://github.com/cloudflare/workers-sdk/blob/wrangler%404.171.0/packages/miniflare/src/http/server.ts#L11-L17 https://github.com/microsoft/playwright/blob/v1.65.1/packages/playwright/src/index.ts#L145-L150
      ignoreHTTPSErrors: true,
      // CI で落ちたテストを、上げたレポートのトレースで追えるようにする。既定の off では、エラーと差分の画像しか残らない
      // https://github.com/microsoft/playwright/blob/v1.65.1/packages/playwright/src/index.ts#L82
      trace: "retain-on-failure",
    },
    webServer: {
      // Linux の WebKit は https でないページで Secure の Cookie を捨て、Cloudflare のアダプターの astro preview は Vite に https の設定を渡さないため、wrangler dev で開く
      // https://gitlab.gnome.org/GNOME/libsoup/-/blob/3.6.5/libsoup/cookies/soup-cookie-jar.c#L630-L634 https://github.com/withastro/astro/blob/%40astrojs/cloudflare%4014.4.9/packages/integrations/cloudflare/src/entrypoints/preview.ts#L37-L55
      // ビルドした dist はテストを集めるときに要るため、ここではビルドしない。wrangler dev は、astro build が書く .wrangler/deploy/config.json から、ビルドしたものの設定を読む
      // https://github.com/cloudflare/workers-sdk/blob/wrangler%404.171.0/packages/wrangler/src/api/startDevWorker/ConfigController.ts#L832-L834
      command: `pnpm exec wrangler dev --local-protocol https --ip ${address} --port ${appPort}`,
      ignoreHTTPSErrors: true,
      url: baseURL,
    },
  });

export default config;
