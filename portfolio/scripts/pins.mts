import process from "node:process";

import { array, boolean, number, object, string } from "astro/zod";

import { githubUrl } from "../src/person.ts";

interface Failure {
  readonly message: string;
}

interface Repository {
  readonly description: string | null;
  readonly forkCount: number;
  readonly isPrivate: boolean;
  readonly name: string;
  readonly primaryLanguage: { readonly color: string | null; readonly name: string } | null;
  readonly stargazerCount: number;
  readonly url: string;
}

// 説明と言語は、GitHub になければ空文字にする
interface Pin {
  readonly description: string;
  readonly forks: number;
  readonly id: string;
  readonly language: string;
  readonly languageColor: string;
  readonly name: string;
  readonly position: number;
  readonly stars: number;
  readonly url: string;
}

// GitHub の応答を待つ時間の上限（ミリ秒）
const deadline = 30_000,
  // GraphQL API は、クエリの失敗をステータス 200 の本文で返す
  failureSchema = object({ errors: array(object({ message: string() })).default([]) }),
  login = new URL(githubUrl).pathname.replace("/", ""),
  none = 0,
  pinnedSchema = object({
    data: object({
      user: object({
        pinnedItems: object({
          nodes: array(
            object({
              description: string().nullable(),
              forkCount: number(),
              isPrivate: boolean(),
              name: string(),
              primaryLanguage: object({ color: string().nullable(), name: string() }).nullable(),
              stargazerCount: number(),
              url: string(),
            }),
          ),
        }),
      }),
    }),
  }),
  pinsIn = (body: unknown): Pin[] => {
    const { errors } = failureSchema.parse(body);
    if (errors.length > none) {
      const messages = errors.map(({ message }: Failure): string => message);
      throw new Error(`GitHub からピンを取得できない: ${messages.join("、")}`);
    }
    const { user } = pinnedSchema.parse(body).data,
      // 自分のトークンでビルドしても、自分にしか見えないリポジトリを公開のページに載せないため
      shown = user.pinnedItems.nodes.filter(({ isPrivate }: Repository): boolean => !isPrivate);
    return shown.map((repository: Repository, position: number): Pin => {
      const { description, forkCount, name, primaryLanguage, stargazerCount, url } = repository,
        { color, name: language } = primaryLanguage ?? { color: "", name: "" };
      return {
        description: description ?? "",
        forks: forkCount,
        id: name,
        language,
        languageColor: color ?? "currentColor",
        name,
        position,
        stars: stargazerCount,
        url,
      };
    });
  },
  // ピンは、リポジトリと gist を合わせて 6 つまで選べる。gist のピンは載せない
  // https://github.com/github/docs/blob/85f35436550ee9843a0e0c3a2b95b0017defb77c/content/account-and-profile/how-tos/profile-customization/pinning-items-to-your-profile.md?plain=1#L30
  query = `query ($login: String!) {
    user(login: $login) {
      pinnedItems(first: 6, types: REPOSITORY) {
        nodes {
          ... on Repository {
            description
            forkCount
            isPrivate
            name
            primaryLanguage {
              color
              name
            }
            stargazerCount
            url
          }
        }
      }
    }
  }`,
  // GitHub のプロフィールでピンしている公開のリポジトリを、ピンの順に返す。
  // 型の検査と lint もコレクションを読み込むため、トークンがなくても止めずに空を返す。空のままページを作ることは、src/layouts/projects.astro が止める
  requestPins = async (): Promise<Pin[]> => {
    const token = process.env["GITHUB_TOKEN"] ?? "";
    if (token === "") {
      return [];
    }
    const response = await fetch("https://api.github.com/graphql", {
      body: JSON.stringify({ query, variables: { login } }),
      headers: { Authorization: `Bearer ${token}` },
      method: "POST",
      signal: AbortSignal.timeout(deadline),
    });
    if (!response.ok) {
      throw new Error(`GitHub からピンを取得できない: ${String(response.status)}`);
    }
    return pinsIn(await response.json());
  };

export { requestPins };
