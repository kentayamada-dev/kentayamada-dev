import type { PlaywrightTestConfig } from "@playwright/test";
import { defineConfig, devices } from "@playwright/test";

// テストは、すべての場面のタブを 1 つのブラウザで並べて開いて撮る。Firefox と WebKit は、既定の 5 秒では撮り終えないことがあったため延ばす。単位はミリ秒
const captureTimeout = 30_000,
  // 撮る時間を延ばしたぶん、テストの既定の 30 秒も延ばす。単位はミリ秒
  caseTimeout = 120_000,
  config: PlaywrightTestConfig = defineConfig({
    expect: { timeout: captureTimeout },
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
    // 比べる相手の画像をテストが名前で選ぶため、画像の名前にプロジェクト名やテストの名前を入れさせない。
    // 画像はリポジトリに置かず、package.json の test:embed と test:visual がその場で撮る。場所を変えるときは、.gitignore も合わせる
    snapshotPathTemplate: "{testDir}/__screenshots__/{arg}{ext}",
    testDir: "e2e",
    timeout: caseTimeout,
    use: {
      // ブラウザは compose.yaml の weather-playwright のサービスで動かすため、そこにつなぐ。
      // つなぐ先のサービス名か SERVER_PORT を変えるときは、ここも合わせる
      // https://github.com/microsoft/playwright/blob/v1.65.1/docs/src/api/class-browsertype.md?plain=1#L124-L138
      connectOptions: { wsEndpoint: "ws://weather-playwright:3000/" },
      // CI で落ちたテストを、上げたレポートのトレースで追えるようにする。既定の off では、エラーと差分の画像しか残らない
      // https://github.com/microsoft/playwright/blob/v1.65.1/packages/playwright/src/index.ts#L82
      trace: "retain-on-failure",
    },
  });

export default config;
