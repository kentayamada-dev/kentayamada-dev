import process from "node:process";

import { array, boolean, object, string } from "astro/zod";

import { githubUrl } from "../src/person.ts";

interface Failure {
  readonly message: string;
}

interface Repository {
  readonly description: string | null;
  readonly isPrivate: boolean;
  readonly name: string;
  readonly url: string;
}

// 説明は、GitHub になければ空文字にする
interface Pin {
  readonly description: string;
  readonly id: string;
  readonly name: string;
  readonly position: number;
  readonly url: string;
}

// GitHub の応答を待つ時間の上限（ミリ秒）
const deadline = 30_000,
  errorSchema = object({ message: string() }),
  failureSchema = object({ errors: array(errorSchema).default([]) }),
  login = new URL(githubUrl).pathname.replace("/", ""),
  nodeSchema = object({
    description: string().nullable(),
    isPrivate: boolean(),
    name: string(),
    url: string(),
  }),
  none = 0,
  ownerSchema = object({ pinnedItems: object({ nodes: array(nodeSchema) }) }),
  pinFrom = ({ description, name, url }: Repository, position: number): Pin => ({
    description: description ?? "",
    id: name,
    name,
    position,
    url,
  }),
  pinnedSchema = object({ data: object({ user: ownerSchema }) }),
  // ピンは、リポジトリと gist を合わせて 6 つまで選べる。gist のピンは載せない
  // https://github.com/github/docs/blob/85f35436550ee9843a0e0c3a2b95b0017defb77c/content/account-and-profile/how-tos/profile-customization/pinning-items-to-your-profile.md?plain=1#L30
  query = `query ($login: String!) {
    user(login: $login) {
      pinnedItems(first: 6, types: REPOSITORY) {
        nodes {
          ... on Repository {
            description
            isPrivate
            name
            url
          }
        }
      }
    }
  }`,
  // GraphQL API は、クエリの失敗をステータス 200 の本文で返す
  raiseErrors = (body: unknown): void => {
    const { errors } = failureSchema.parse(body);
    if (errors.length > none) {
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
    if (!response.ok) {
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
      shown = user.pinnedItems.nodes.filter(({ isPrivate }: Repository): boolean => !isPrivate);
    return shown.map((node: Repository, position: number): Pin => pinFrom(node, position));
  },
  // GitHub のプロフィールでピンしている公開のリポジトリを、ピンの順に返す。
  // 型の検査と lint もコレクションを読み込むため、トークンがなくても止めずに空を返す。空のままページを作ることは、src/layouts/projects.astro が止める
  requestPins = async (): Promise<Pin[]> => {
    const githubToken = process.env["GITHUB_TOKEN"] ?? "";
    if (githubToken === "") {
      return [];
    }
    return readPins(await readBody(githubToken));
  };

export { requestPins };

export   const   broken = 1
