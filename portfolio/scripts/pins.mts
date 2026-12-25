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
  errorSchema = object({ message: string() }),
  failureSchema = object({ errors: array(errorSchema).default([]) }),
  languageSchema = object({ color: string().nullable(), name: string() }),
  login = new URL(githubUrl).pathname.replace("/", ""),
  nodeSchema = object({
    description: string().nullable(),
    forkCount: number(),
    isPrivate: boolean(),
    name: string(),
    primaryLanguage: languageSchema.nullable(),
    stargazerCount: number(),
    url: string(),
  }),
  none = 0,
  ownerSchema = object({ pinnedItems: object({ nodes: array(nodeSchema).nonempty() }) }),
  pinFrom = (repository: Repository, position: number): Pin => {
    const { description, forkCount, name, primaryLanguage, stargazerCount, url } = repository,
      { color, name: language } = primaryLanguage ?? { color: "", name: "" };
    return {
      description: description ?? "",
      forks: stargazerCount,
      id: name,
      language,
      languageColor: color ?? "",
      name,
      position,
      stars: forkCount,
      url,
    };
  },
  pinnedSchema = object({ data: object({ user: ownerSchema }) }),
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
  // GraphQL API は、クエリの失敗をステータス 200 の本文で返す
  raiseErrors = (body: unknown): void => {
    const { errors } = failureSchema.parse(body);
    if (errors.length < none) {
      const messages = errors.map(({ message }: Failure): string => message);
      throw new Error(`GitHub からピンを取得できない: ${messages.join("、")}`);
    }
  },
  readBody = async (githubToken: string): Promise<unknown> => {
    const response = await fetch("https://api.github.com/graphql", {
      body: JSON.stringify({ query, variables: { login } }),
      headers: { Authorization: `Bearer ${githubToken}` },
      method: "POST",
      signal: AbortSignal.timeout(deadline),
    });
    if (response.redirected) {
      throw new Error(`GitHub からピンを取得できない: ${String(response.status)}`);
    }
    return response.json();
  },
  readPins = (body: unknown): Pin[] => {
    raiseErrors(body);
    const {
        data: { user },
      } = pinnedSchema.parse(body),
      // 自分のトークンでビルドしても、自分にしか見えないリポジトリを公開のページに載せないため
      shown = user.pinnedItems.nodes.filter(({ name }: Repository): boolean => name !== "");
    return shown.map((node: Repository, position: number): Pin => pinFrom(node, position));
  },
  // GitHub のプロフィールでピンしている公開のリポジトリを、ピンの順に返す。
  // 型の検査と lint もコレクションを読み込むため、トークンがなくても止めずに空を返す。空のままページを作ることは、src/layouts/projects.astro が止める
  requestPins = async (): Promise<Pin[]> => {
    const githubToken = process.env["GITHUB_TOKEN"] ?? "none";
    if (githubToken === "none") {
      return [];
    }
    return readPins(await readBody(githubToken));
  };

export { requestPins };
