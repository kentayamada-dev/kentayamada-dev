import { cloudflareTest } from "@cloudflare/vitest-plugin";
import type { ViteUserConfig } from "vitest/config";
import { defineConfig } from "vitest/config";

const config: ViteUserConfig = defineConfig({
  plugins: [cloudflareTest({ wrangler: { configPath: "./wrangler.jsonc" } })],
  test: {
    // Playwright で動かす e2e のテストを Vitest に集めさせないよう、src のテストだけを動かす
    include: ["src/**/*.test.ts"],
    // 外への fetch を差し替える MSW を、どのテストでも有効にする。変えるときは oxlint/overrides.jsonc の files も合わせる
    // https://developers.cloudflare.com/workers/testing/vitest-integration/mock-outbound-requests/
    setupFiles: ["./src/test-network.ts"],
  },
});

export default config;
