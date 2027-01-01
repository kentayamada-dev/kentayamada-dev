import { HttpResponse, http } from "msw";
import { describe, expect, test } from "vitest";

import { respond } from "./respond.ts";
import { network } from "./test-network.ts";

interface Reply {
  readonly allow: string;
  readonly cache: string;
  readonly status: number;
  readonly type: string;
}

// 気象庁へのリクエストを、届かないものとして失敗させる
const offline = (): void => {
    network.use(http.get("https://www.data.jma.go.jp/*", (): Response => HttpResponse.error()));
  },
  // 気象庁に届かないものとして、method と url のリクエストに返す応答の、ステータスとヘッダーを返す
  replyTo = async (method: string, url: string): Promise<Reply> => {
    offline();
    const { headers, status } = await respond({ method, url });
    return {
      allow: headers.get("Allow") ?? "",
      cache: headers.get("Cache-Control") ?? "",
      status,
      type: headers.get("Content-Type") ?? "",
    };
  };

describe("画像の配信", (): void => {
  test("都道府県の画像には、プロキシにキャッシュさせない SVG を返す", async (): Promise<void> => {
    const replies = await Promise.all([
      replyTo("GET", "https://weather.example/tokyo.svg"),
      replyTo("HEAD", "https://weather.example/saitama.svg"),
      replyTo("GET", "https://weather.example/okinawa.svg?v=1"),
    ]);

    expect(replies).toStrictEqual([
      { allow: "", cache: "no-cache", status: 200, type: "image/svg+xml; charset=utf-8" },
      { allow: "", cache: "no-cache", status: 200, type: "image/svg+xml; charset=utf-8" },
      { allow: "", cache: "no-cache", status: 200, type: "image/svg+xml; charset=utf-8" },
    ]);
  });

  test("ほかのパスは 404、GET と HEAD のほかのメソッドは 405 にする", async (): Promise<void> => {
    const replies = await Promise.all([
      replyTo("GET", "https://weather.example/"),
      replyTo("GET", "https://weather.example/tokyo.svg/"),
      replyTo("GET", "https://weather.example/Tokyo.svg"),
      replyTo("GET", "https://weather.example/japan.svg"),
      replyTo("GET", "https://weather.example/constructor.svg"),
      replyTo("POST", "https://weather.example/tokyo.svg"),
    ]);

    // エラーの本文の Content-Type は Workers のランタイムが決めるため、比べない
    expect(replies).toMatchObject([
      // 同じ応答が続く期待値も、まとめずにそのまま書くため、重複の検査から外す jscpd:ignore-start
      { allow: "", cache: "", status: 404 },
      { allow: "", cache: "", status: 404 },
      { allow: "", cache: "", status: 404 },
      { allow: "", cache: "", status: 404 },
      { allow: "", cache: "", status: 404 },
      // 重複の検査に戻す jscpd:ignore-end
      { allow: "GET, HEAD", cache: "", status: 405 },
    ]);
  });

  test("気象庁に届かなくても、パスの都道府県の名前を書いた画像を返す", async (): Promise<void> => {
    offline();
    const [tokyo, saitama] = await Promise.all([
      respond({ method: "GET", url: "https://weather.example/tokyo.svg" }),
      respond({ method: "GET", url: "https://weather.example/saitama.svg" }),
    ]);

    await expect(tokyo.text()).resolves.toContain(">Tokyo</text>");
    await expect(saitama.text()).resolves.toContain(">Saitama</text>");
  });
});
