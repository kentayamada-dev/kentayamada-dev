import { chromium } from "@playwright/test";
import { dev } from "astro";

import { browserServer } from "./e2e/browser-server.ts";
import { cardPath } from "./scripts/card-path.mts";
import { locales } from "./src/locales.ts";

// ブラウザにつなぐ前に起動する。つないだあとに起動すると、ページを開くときに接続が切れるため。
// 開発サーバーのツールバーは、画像に写り込まないよう、出させない
const astroServer = await dev({ devToolbar: { enabled: false } }),
  browser = await chromium.connect(browserServer.wsEndpoint, {
    exposeNetwork: browserServer.exposeNetwork,
  }),
  imageHeight = 630,
  imageWidth = 1200;

await Promise.all(
  locales.map(async (locale): Promise<void> => {
    const page = await browser.newPage({
        baseURL: `http://127.0.0.1:${String(astroServer.address.port)}`,
        viewport: { height: imageHeight, width: imageWidth },
      }),
      path = cardPath(locale),
      [response] = await Promise.all([page.waitForResponse(path), page.goto(path)]);
    // エラーのページを撮って、いまの画像を上書きしないため
    if (!response.ok()) {
      throw new Error(`${path} を開けません`);
    }
    await page.screenshot({ path: `src/assets/og/${locale}.png` });
  }),
);
await browser.close();
await astroServer.stop();
