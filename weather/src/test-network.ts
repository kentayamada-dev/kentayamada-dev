import { setupNetwork } from "@msw/cloudflare";
import { afterAll, afterEach, beforeAll } from "vitest";

// テストの外への fetch を、テストごとに network.use で決めた応答に差し替える
// https://developers.cloudflare.com/workers/testing/vitest-integration/mock-outbound-requests/
const network: ReturnType<typeof setupNetwork> = setupNetwork();

// 既定の warn では、応答を決めていないリクエストが本物の気象庁に届くため、失敗させる
// https://github.com/mswjs/msw/blob/v3.0.10/src/core/experimental/define-network.ts#L201
network.configure({ onUnhandledFrame: "error" });

beforeAll(async (): Promise<void> => {
  await network.enable();
});

afterEach((): void => {
  network.resetHandlers();
});

afterAll(async (): Promise<void> => {
  await network.disable();
});

export { network };
