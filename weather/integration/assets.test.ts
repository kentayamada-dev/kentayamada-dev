import { describe, expect, test, vi } from "vitest";
import { createTestHarness } from "wrangler";

interface Answer {
  readonly path: string;
  readonly status: number;
  readonly type: string;
}

// デプロイするときと同じ設定で、静的アセットの振り分けから通して paths を開き、応答のステータスと Content-Type を返す
const answersTo = async (paths: readonly string[]): Promise<Answer[]> => {
  const server = createTestHarness({ workers: [{ configPath: "./wrangler.jsonc" }] });
  try {
    await server.listen();
    return await Promise.all(
      paths.map(async (path): Promise<Answer> => {
        const { headers, status } = await server.fetch(path);
        return { path, status, type: headers.get("Content-Type") ?? "" };
      }),
    );
  } finally {
    await server.close();
  }
};

describe("静的アセットの振り分け", (): void => {
  test("画像の URL には Worker が画像を、ほかの URL には静的な 404 のページを返す", async (): Promise<void> => {
    // Worker から外への fetch は Node.js の globalThis.fetch を通るため、気象庁へ送らずに失敗させる
    // https://github.com/cloudflare/cloudflare-docs/blob/06018372b584cb7aa48e217e2fcbb09363563e0d/src/content/docs/workers/testing/test-server/prepare-test-state.mdx?plain=1#L187
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("offline"));

    const answers = await answersTo(["/tokyo.svg", "/", "/favicon.ico"]);

    expect(answers).toStrictEqual([
      { path: "/tokyo.svg", status: 200, type: "image/svg+xml; charset=utf-8" },
      { path: "/", status: 404, type: "text/html; charset=utf-8" },
      { path: "/favicon.ico", status: 404, type: "text/html; charset=utf-8" },
    ]);
  });
});
