import { weatherImage } from "./image.ts";
import { prefectures } from "./prefectures.ts";
import { weatherIn } from "./weather.ts";

// /saitama.svg のような、都道府県の名前を付けた画像のパス
const imagePath = /^\/(?<name>[a-z]+)\.svg$/v,
  methodNotAllowed = 405,
  notFound = 404,
  respond = async ({
    method,
    url,
  }: Readonly<Pick<Request, "method" | "url">>): Promise<Response> => {
    const { name = "" }: Partial<Record<string, string>> =
        imagePath.exec(new URL(url).pathname)?.groups ?? {},
      prefecture = prefectures.get(name);
    if (!prefecture) {
      return new Response("Not Found", { status: notFound });
    }
    if (method !== "GET" && method !== "HEAD") {
      return new Response("Method Not Allowed", {
        headers: { Allow: "GET, HEAD" },
        status: methodNotAllowed,
      });
    }
    const at = Date.now();
    return new Response(weatherImage(at, prefecture.name, await weatherIn(prefecture, at)), {
      headers: {
        // README の画像は GitHub のプロキシ（Camo）を通して配信され、更新が反映されないときは Cache-Control に no-cache を返すよう案内されているため
        // https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/about-anonymized-urls
        "Cache-Control": "no-cache",
        "Content-Type": "image/svg+xml; charset=utf-8",
      },
    });
  };

export { respond };
