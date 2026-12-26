import { cloudflare } from "@cloudflare/vite-plugin";
import basicSsl from "@vitejs/plugin-basic-ssl";
import type { UserConfig } from "vite";
import { defineConfig } from "vite";

// astro preview は Vite に https の設定を渡さないため、ビルドしたページを https で配信するときは、この設定で Vite を直接動かす。
// vite.config.ts という名前にすると、Vitest もこの設定を読むため、別の名前にする
// https://github.com/withastro/astro/blob/%40astrojs/cloudflare%4015.0.0/packages/integrations/cloudflare/src/entrypoints/preview.ts#L36-L54 https://github.com/vitest-dev/vitest/blob/v5.1.2/docs/config/index.md?plain=1#L13
const config: UserConfig = defineConfig({
  plugins: [cloudflare(), basicSsl()],
});

export default config;
