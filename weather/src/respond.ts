import { tokyoSvg } from "./tokyo-svg.ts";
import { tokyoWeather } from "./tokyo-weather.ts";

const methodNotAllowed = 405,
  notFound = 404,
  respond = async ({
    method,
    url,
  }: Readonly<Pick<Request, "method" | "url">>): Promise<Response> => {
    if (new URL(url).pathname !== "/tokyo.svg") {
      return new Response("Not Found", { status: notFound });
    }
    if (method !== "GET" && method !== "HEAD") {
      return new Response("Method Not Allowed", {
        headers: { Allow: "GET, HEAD" },
        status: methodNotAllowed,
      });
    }
    const at = Date.now();
    return new Response(tokyoSvg(at, await tokyoWeather(at)), {
      headers: {
        // README の画像は GitHub のプロキシ（Camo）を通して配信され、更新が反映されないときは Cache-Control に no-cache を返すよう案内されているため
        // https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/about-anonymized-urls
        "Cache-Control": "no-cache",
        "Content-Type": "image/svg+xml; charset=utf-8",
      },
    });
  };

export { respond };
