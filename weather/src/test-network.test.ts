import { describe, expect, test } from "vitest";

describe("テストの外への fetch", (): void => {
  test("応答を決めていない .xml の URL も、外へ送らずに失敗させる", async (): Promise<void> => {
    await expect(
      fetch("https://www.data.jma.go.jp/developer/xml/data/20261215020000_0_VPFD51_130000.xml"),
    ).rejects.toThrow("応答を決めていないリクエストは、外へ送らない");
  });
});
