interface BrowserServer {
  readonly exposeNetwork: string;
  readonly wsEndpoint: string;
}

// ブラウザは compose.yaml の playwright のサービスで動かすため、そこにつなぐ。
// つなぐ側のコンテナのループバックで待ち受けるサーバーに、ブラウザから届くようにする
// https://github.com/microsoft/playwright/blob/v1.65.1/docs/src/api/class-browsertype.md?plain=1#L124-L138
export const browserServer: BrowserServer = {
  exposeNetwork: "<loopback>",
  // つなぐ先の compose.yaml の playwright のサービス名か SERVER_PORT を変えるときは、ここも合わせる
  wsEndpoint: "ws://playwright:3000/",
};
