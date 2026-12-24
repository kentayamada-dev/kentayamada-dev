import { describe, expect, test, vi } from "vitest";

import { requestPins } from "./pins.mts";

type Json = Readonly<Record<string, unknown>>;

// トークンを渡したことにし、GitHub への fetch を、決めた応答に差し替える
const answer = (body: unknown, status: number): void => {
    const response = Response.json(body, { status });
    vi.stubEnv("GITHUB_TOKEN", "dummy");
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(response));
  },
  pinned = (nodes: readonly Json[]): Json => ({ data: { user: { pinnedItems: { nodes } } } }),
  repository = (name: string, others: Json): Json => {
    const defaults = {
      description: "",
      forkCount: 0,
      isPrivate: false,
      name,
      primaryLanguage: { color: "#3178c6", name: "TypeScript" },
      stargazerCount: 0,
      url: `https://github.com/octocat/${name}`,
    };
    return Object.assign(defaults, others);
  };

describe("ピンしたリポジトリの読み取り", (): void => {
  test("カードに出す項目を、ピンの順に返す", async (): Promise<void> => {
    const zebra = repository("zebra", { description: "Stripes.", forkCount: 1, stargazerCount: 5 });
    answer(pinned([zebra, repository("apple", {})]), 200);

    await expect(requestPins()).resolves.toStrictEqual([
      {
        description: "Stripes.",
        forks: 1,
        id: "zebra",
        language: "TypeScript",
        languageColor: "#3178c6",
        name: "zebra",
        position: 0,
        stars: 5,
        url: "https://github.com/octocat/zebra",
      },
      {
        description: "",
        forks: 0,
        id: "apple",
        language: "TypeScript",
        languageColor: "#3178c6",
        name: "apple",
        position: 1,
        stars: 0,
        url: "https://github.com/octocat/apple",
      },
    ]);
  });
});

describe("項目の値やピンがないとき", (): void => {
  test("説明・言語・言語の色がなくても読める", async (): Promise<void> => {
    const colorless = repository("colorless", { primaryLanguage: { color: null, name: "Text" } }),
      empty = repository("empty", { description: null, primaryLanguage: null });
    answer(pinned([colorless, empty]), 200);

    await expect(requestPins()).resolves.toMatchObject([
      { language: "Text", languageColor: "currentColor", name: "colorless" },
      { description: "", language: "", name: "empty" },
    ]);
  });

  test("ピンがなければ空を返す", async (): Promise<void> => {
    answer(pinned([]), 200);

    await expect(requestPins()).resolves.toStrictEqual([]);
  });

  test("公開しているピンがなければ空を返す", async (): Promise<void> => {
    answer(pinned([repository("secret", { isPrivate: true })]), 200);

    await expect(requestPins()).resolves.toStrictEqual([]);
  });
});

describe("ピンを取得できないとき", (): void => {
  test("トークンがなければ、GitHub に送らずに空を返す", async (): Promise<void> => {
    answer({ message: "Unauthorized" }, 401);
    vi.stubEnv("GITHUB_TOKEN", "");

    await expect(requestPins()).resolves.toStrictEqual([]);
  });

  test("エラーのステータスなら、ステータスを書いて失敗する", async (): Promise<void> => {
    answer({ message: "Forbidden" }, 403);

    await expect(requestPins()).rejects.toThrow("GitHub からピンを取得できない: 403");
  });

  test("200 でもクエリが失敗していれば、理由を書いて失敗する", async (): Promise<void> => {
    answer({ data: { user: null }, errors: [{ message: "Something went wrong" }] }, 200);

    await expect(requestPins()).rejects.toThrow("ピンを取得できない: Something went wrong");
  });
});
