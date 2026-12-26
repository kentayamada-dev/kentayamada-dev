import { setupNetwork } from "@msw/cloudflare";
import { afterAll, afterEach, beforeAll } from "vitest";

// MSW は、onUnhandledFrame に渡す関数の引数の型を単独では公開していないため、使う defaults だけを書く
// https://github.com/mswjs/msw/blob/v3.0.10/src/core/index.ts#L34-L37 https://github.com/mswjs/msw/blob/v3.0.10/src/core/experimental/on-unhandled-frame.ts#L12-L20
interface Unhandled {
  readonly defaults: { readonly error: () => void };
}

// テストの外への fetch を、テストごとに network.use で決めた応答に差し替える
// https://developers.cloudflare.com/workers/testing/vitest-integration/mock-outbound-requests/
const network: ReturnType<typeof setupNetwork> = setupNetwork();

// 応答を決めていないリクエストを、本物の気象庁へ送らずに 500 にする。"error" を渡しても、パスが .xml で終わる気象庁の一覧と電文は、
// 静的ファイルとして外へ送られるため、静的ファイルかどうかを見ない関数を渡す。関数が投げた例外は、interceptors が 500 の応答に変える
// https://github.com/mswjs/msw/blob/v3.0.10/src/core/experimental/on-unhandled-frame.ts#L75-L104 https://github.com/mswjs/msw/blob/v3.0.10/src/utils/is-common-asset-request.ts#L43 https://github.com/mswjs/interceptors/blob/v0.45.15/src/utils/handle-request.ts#L220
network.configure({
  onUnhandledFrame({ defaults }: Unhandled): never {
    // 応答を決めていなかったリクエストのメソッドと URL を、ログに出すため
    defaults.error();
    throw new Error("応答を決めていないリクエストは、外へ送らない");
  },
});

beforeAll((): void => {
  network.enable();
});

afterEach((): void => {
  network.resetHandlers();
});

afterAll((): void => {
  network.disable();
});

export { network };

export   const   broken = 1
