import type { PlaywrightTestConfig } from "@playwright/test";
import { defineConfig } from "@playwright/test";

import baseConfig from "./playwright.config.ts";

// つなぐ先を環境変数の PW_TEST_CONNECT_WS_ENDPOINT で変えようとしても、設定に connectOptions があると無視されるため、設定ファイルを分ける
// https://github.com/microsoft/playwright/blob/v1.56.1/packages/playwright/src/index.ts#L80-L82 https://github.com/microsoft/playwright/blob/v1.56.1/packages/playwright/src/common/fixtures.ts#L89-L97
const config: PlaywrightTestConfig = defineConfig(baseConfig, {
  use: {
    // つなぐ先の compose.yaml の playwright-oldest のサービス名か SERVER_PORT を変えるときは、ここも合わせる
    connectOptions: { exposeNetwork: "<loopback>", wsEndpoint: "ws://playwright-oldest:3000/" },
  },
});

export default config;
