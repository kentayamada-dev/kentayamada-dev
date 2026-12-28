import type { PlaywrightTestConfig, PlaywrightTestProject } from "@playwright/test";
import { defineConfig, devices } from "@playwright/test";

import targets from "./playwright.projects.json" with { type: "json" };

interface Target {
  readonly device: string;
  readonly name: string;
}

// Linux の WebKit は https でないページで Secure の Cookie を捨てるため、https で開く
// https://github.com/GNOME/libsoup/blob/3.6.5/libsoup/cookies/soup-cookie-jar.c#L630-L634
const baseURL = new URL("https://127.0.0.1:4321"),
  // Chromium は ignoreHTTPSErrors でも自己署名の証明書をいったん拒んで接続を切り、preview のログにエラーを残すため、検証で拒ませない。
  // ブラウザに args を渡させる compose.yaml の playwright のサービスの --unsafe を外すときは、ここも外す
  // https://github.com/chromium/chromium/blob/159.0.8154.6/net/socket/ssl_client_socket_impl.cc#L1236-L1254 https://github.com/chromium/chromium/blob/159.0.8154.6/components/network_session_configurator/browser/network_session_configurator.cc#L827-L828
  chromiumLaunchOptions = { args: ["--ignore-certificate-errors"] },
  projectFrom = ({ device, name }: Target): PlaywrightTestProject => {
    // Playwright の devices の定義を書き換えないよう、複製してから足す
    const use = structuredClone(devices[device]);
    if (typeof use !== "object") {
      throw new TypeError(`Playwright に ${device} という端末の定義がありません`);
    }
    if (use.defaultBrowserType === "chromium") {
      return { name, use: Object.assign(use, { launchOptions: chromiumLaunchOptions }) };
    }
    return { name, use };
  },
  config: PlaywrightTestConfig = defineConfig({
    // 再試行を設定しても、再試行で通ったテスト（flaky）を成功として扱わせないため
    // https://github.com/microsoft/playwright/blob/v1.65.1/docs/src/test-api/class-testconfig.md?plain=1#L113-L117 https://github.com/microsoft/playwright/blob/v1.65.1/docs/src/test-retries-js.md?plain=1#L83
    failOnFlakyTests: true,
    // テストに test.only が残ると、ほかのテストを動かさないまま通るため
    // https://github.com/microsoft/playwright/blob/v1.65.1/docs/src/test-api/class-testconfig.md?plain=1#L131-L135
    forbidOnly: true,
    // 既定では同じファイルのテストを 1 つの worker で順に動かし、テストの多い e2e/pages.spec.ts が終わるまで、ほかの worker が空くため
    // https://github.com/microsoft/playwright/blob/v1.66.0/docs/src/test-parallel-js.md?plain=1#L8
    fullyParallel: true,
    // CI がプロジェクトごとにジョブを分けるときにも読めるよう、一覧は JSON に書く。
    // Playwright の端末の定義に Firefox のスマートフォンはないため、Android の Chrome と iOS の Safari だけをまねる
    // https://github.com/microsoft/playwright/blob/v1.65.1/packages/isomorphic/deviceDescriptorsSource.json
    // いちばん幅の狭い端末を変えるときは、e2e/overflow.spec.ts で横のはみ出しを見る幅も合わせる
    projects: targets.map((target: Target): PlaywrightTestProject => projectFrom(target)),
    // CI で失敗したときに差分の画像を見られるよう、HTML のレポートも書き出す。
    // コンテナのなかで開いてもホストのブラウザからは届かず、閉じるまでテストが終わらないため、開かせない
    // https://github.com/microsoft/playwright/blob/v1.65.1/packages/playwright/src/reporters/html.ts#L173-L177
    reporter: [["list"], ["html", { open: "never" }]],
    // ブラウザどうしの見た目を比べるため、画像の名前にプロジェクト名を入れず、どのプロジェクトも同じ画像と比べる。
    // 画像はリポジトリに置かず、package.json の test:visual がその場で撮る。場所を変えるときは、.gitignore も合わせる
    snapshotPathTemplate: "{testDir}/__screenshots__/{arg}{ext}",
    testDir: "e2e",
    // つなぐブラウザのサーバーは compose.yaml が環境変数で渡し、use に connectOptions を書いても使われない
    // https://github.com/microsoft/playwright/blob/v1.66.0/packages/playwright/src/index.ts#L215-L217
    use: {
      baseURL: baseURL.origin,
      // 自己署名の証明書（@vitejs/plugin-basic-ssl が作る）で、preview が https を受けるため。request のフィクスチャにも効く
      // https://github.com/vitejs/vite-plugin-basic-ssl/blob/v2.3.0/src/index.ts#L16-L35 https://github.com/microsoft/playwright/blob/v1.65.1/packages/playwright/src/index.ts#L145-L150
      ignoreHTTPSErrors: true,
      // CI で落ちたテストを、上げたレポートのトレースで追えるようにする。既定の off では、エラーと差分の画像しか残らない
      // https://github.com/microsoft/playwright/blob/v1.65.1/packages/playwright/src/index.ts#L82
      trace: "retain-on-failure",
    },
    webServer: {
      // ビルドしたページはテストを集めるときに要るため、ここではビルドせず、テストより前にビルドしたものを開く
      // テストの終わりに止めた preview のプロセスがコンテナに残ると、Vite はまだ動いていると見なし、test:visual が続けて動かす 2 回目を起動しないため、preview には --bypass-lock を付ける
      // https://github.com/vitejs/vite/blob/v8.4.2/packages/vite/src/node/commandLock.ts#L117-L142
      command: `pnpm preview --host ${baseURL.hostname} --port ${baseURL.port}`,
      ignoreHTTPSErrors: true,
      url: baseURL.origin,
    },
  });

export default config;
