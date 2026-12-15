import { weatherImage } from "./image.ts";
import type { Prefecture } from "./prefectures.ts";
import { prefectures } from "./prefectures.ts";
import { weatherIn } from "./weather.ts";

// /saitama.svg のような画像のパスを、都道府県の名前に置き換える。
// 合わないパスは「/」から始まるまま残るため、どの都道府県の名前とも一致しない
const imagePath = /^\/(?<name>[a-z]+)\.svg$/v,
  methodNotAllowed = 405,
  notFound = 404,
  // パスが、どの都道府県の画像でもないときに使う
  nowhere: Prefecture = { area: "", name: "", office: "", station: "" },
  respond = async ({
    method,
    url,
  }: Readonly<Pick<Request, "method" | "url">>): Promise<Response> => {
    const at = Date.now(),
      prefecture = prefectures.get(new URL(url).pathname.replace(imagePath, "$<name>")) ?? nowhere;
    if (prefecture === nowhere) {
      return new Response("Not Found", { status: notFound });
    }
    if (method !== "GET" && method !== "HEAD") {
      return new Response("Method Not Allowed", {
        headers: { Allow: "GET, HEAD" },
        status: methodNotAllowed,
      });
    }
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
