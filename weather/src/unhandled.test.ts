import { describe, expect, test } from "vitest";

// 応答を決めていない url へ fetch し、応答のステータスか、失敗した理由を返す
const fetchStatus = async (url: string): Promise<number> => {
    const { status } = await fetch(url);
    return status;
  },
  settle = async (url: string): Promise<PromiseSettledResult<number>> => {
    const [result] = await Promise.allSettled([fetchStatus(url)]);
    return result;
  };

describe("応答を決めていないリクエスト", (): void => {
  test("外へ送らずに失敗させる", async (): Promise<void> => {
    const results = await Promise.all([
      settle("https://example.com/"),
      settle("https://example.com/unhandled.xml"),
    ]);

    expect(results).toStrictEqual([
      { reason: new Error("外へ送らずに失敗させる"), status: "rejected" },
      { reason: new Error("外へ送らずに失敗させる"), status: "rejected" },
    ]);
  });
});
