import { cloudflareTest } from "@cloudflare/vitest-plugin";
import type { ViteUserConfig } from "vitest/config";
import { defineConfig } from "vitest/config";

const config: ViteUserConfig = defineConfig({
  plugins: [cloudflareTest({ wrangler: { configPath: "./wrangler.jsonc" } })],
  test: {
    // テストで vi.stubGlobal を使って差し替えた fetch を、次のテストに残さない
    unstubGlobals: true,
  },
});

export default config;
