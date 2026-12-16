import { describe, expect, test } from "vitest";

describe("テストの外への fetch", (): void => {
  test("応答を決めていない .xml の URL には、外へ送らずに 500 を返す", async (): Promise<void> => {
    const response = await fetch(
      "https://www.data.jma.go.jp/developer/xml/data/20261215020000_0_VPFD51_130000.xml",
    );

    expect(response.status).toBe(500);
    await expect(response.text()).resolves.toContain(
      "応答を決めていないリクエストは、外へ送らない",
    );
  });
});
