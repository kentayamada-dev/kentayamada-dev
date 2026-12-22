import { chromium } from "@playwright/test";
import { dev } from "astro";

import { browserServer } from "./e2e/browser-server.ts";
import { cardPath } from "./scripts/card-path.mts";
import { locales } from "./src/locales.ts";

const imageHeight = 630,
  imageWidth = 1200,
  // 開発サーバーのツールバーが画像に写り込まないよう、出させない
  server = await dev({ devToolbar: { enabled: false } }),
  browser = await chromium.connect(browserServer.wsEndpoint, {
    exposeNetwork: browserServer.exposeNetwork,
  }),
  context = await browser.newContext({
    baseURL: `http://127.0.0.1:${String(server.address.port)}`,
    viewport: { height: imageHeight, width: imageWidth },
  });

await Promise.all(
  locales.map(async (locale): Promise<void> => {
    const page = await context.newPage(),
      response = await page.goto(cardPath(locale));
    // エラーのページを撮って、いまの画像を上書きしないため
    if (response === null || !response.ok()) {
      throw new Error(`${cardPath(locale)} を開けません`);
    }
    await page.screenshot({ path: `src/assets/og/${locale}.png` });
  }),
);
await browser.close();
await server.stop();
