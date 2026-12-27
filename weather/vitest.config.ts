import { cloudflareTest } from "@cloudflare/vitest-plugin";
import type { ViteUserConfig } from "vitest/config";
import { defineConfig } from "vitest/config";

import { networkMockPath } from "./paths.ts";

const config: ViteUserConfig = defineConfig({
  test: {
    // Playwright で動かす e2e のテストを Vitest に集めさせないよう、プロジェクトごとに include を書く
    projects: [
      {
        plugins: [cloudflareTest({ wrangler: { configPath: "./wrangler.jsonc" } })],
        test: {
          include: ["src/**/*.test.ts"],
          name: "workers",
          // 外への fetch を差し替える MSW を、src のどのテストでも有効にする
          // https://developers.cloudflare.com/workers/testing/vitest-integration/mock-outbound-requests/
          setupFiles: [`./${networkMockPath}`],
        },
      },
      {
        // 静的アセットの振り分けは cloudflareTest で動かすテストでは通らないため、振り分けのテストは Node.js で動かし、wrangler のテスト用のサーバーを使う
        // https://github.com/cloudflare/cloudflare-docs/blob/06018372b584cb7aa48e217e2fcbb09363563e0d/src/content/docs/workers/testing/vitest-integration/index.mdx?plain=1#L39
        test: { include: ["integration/**/*.test.ts"], name: "integration" },
      },
    ],
  },
});

export default config;
