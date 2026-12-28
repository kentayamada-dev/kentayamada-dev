# weather

## 概要

[`weather/`](../weather/) は、時間帯と天気予報で変わる都道府県ごとの画像を、リクエストごとに描いて返す Cloudflare Worker。 GitHub のプロフィールに表示される [`README.md`](../README.md) の先頭に、東京都の画像を載せる。
画像は 47 都道府県にあり、URL で都道府県を選ぶ。 選べる名前は [`weather/src/prefectures.ts`](../weather/src/prefectures.ts) にある。
画像はリクエストごとに描き、README は書き換えない。 portfolio とは別のアプリで、portfolio のコードや Worker を使わない。 portfolio をなくしても、weather だけで動かせる。
末尾が `.svg` でない URL には、Worker を動かさずに [404 のページ](../weather/public/404.html) を返す。

- [`weather/src/index.ts`](../weather/src/index.ts): Worker の入口
- [`weather/src/respond.ts`](../weather/src/respond.ts): リクエストに画像を返す
- [`weather/src/image.ts`](../weather/src/image.ts): 画像に一言・場所・気温を書く
- [`weather/src/sky.ts`](../weather/src/sky.ts): 天気と時間帯に合わせて空を描く
- [`weather/src/weather.ts`](../weather/src/weather.ts): 気象庁から天気予報の電文を取得し、キャッシュに残す
- [`weather/src/forecast.ts`](../weather/src/forecast.ts): 電文から天気と気温を読む
- [`weather/src/prefectures.ts`](../weather/src/prefectures.ts): 都道府県ごとに読む電文と、天気・気温を読む場所
- [`infra/weather/`](../infra/weather/): Worker と公開するドメインを Terraform で作る
- [デプロイのワークフロー](../.github/workflows/weather-deploy.yml): wrangler で Worker にデプロイする
- [プレビューのワークフロー](../.github/workflows/weather-preview.yml): ラベルを付けた PR の Worker を、PR ごとのプレビューとしてデプロイする
- [`weather/wrangler.jsonc`](../weather/wrangler.jsonc): デプロイのたびに wrangler が当てる、Worker の設定

main に `weather/` の変更が入ると、ワークフローがデプロイする。 Actions の画面から、手動でも動かせる。
手動で動かすときは、main を選ぶ。
本番の URL は、Terraform で付けるドメインだけにし、workers.dev にある本番の URL は使わない。 PR の変更は、ラベルを付けると、PR ごとのプレビューとして workers.dev の URL で開ける。

## 初めて公開する

デプロイしたことのない Worker には、ドメインを付けられない（Cloudflare の API がエラーコード 100124 を返す）。
そのため、Terraform で Worker だけを作ってワークフローでデプロイし、そのあとドメインを付ける。
ドメインを付けるまでは、[`README.md`](../README.md) の画像は表示されない。

1. 「Terraform を実行する」の手順で、`terraform apply -target=cloudflare_worker.weather` を実行し、Worker だけを作る
2. 「デプロイのトークン」に従い、トークンでデプロイできる Worker へ weather を足し、environment にシークレットを登録する
3. デプロイのワークフローを、Actions の画面から手動で動かす
4. もう一度 `terraform apply` を実行して、ドメインを付ける

## Terraform を実行する

Terraform は、infra の Dev Container 内で、[`infra/weather/`](../infra/weather/) に移ってから実行する。 認証情報と state のバケットを用意する手順は、[infra](infra.md) にある。

backend のエンドポイントと変数の値は、アカウントを特定できるため、git で管理しないファイルに書く。

1. [`backend.tfbackend.example`](../infra/weather/backend.tfbackend.example) を `backend.tfbackend` にコピーし、アカウント ID を書き換える
2. [`terraform.tfvars.example`](../infra/weather/terraform.tfvars.example) を `terraform.tfvars` にコピーし、値を書き換える。値の意味は [`variables.tf`](../infra/weather/variables.tf) にある
3. 次のコマンドで初期化してから、`terraform apply` で作る

   ```bash
   terraform init -backend-config=../r2.tfbackend -backend-config=backend.tfbackend
   ```

Terraform は Worker の入れ物とドメインを管理し、コードはワークフローがデプロイする。 公開するホスト名は、[`weather/domain.json`](../weather/domain.json) の `hostname` に書く。 Worker とドメインは、消すか作り直すことのないよう、[`workers.tf`](../infra/weather/workers.tf) で `prevent_destroy` を付けている。 `hostname` や `cloudflare_zone_id` を変えるときと、Worker を消すときは、先に `prevent_destroy` を外す。 workers.dev・プレビューの URL と observability は、デプロイのたびに wrangler が `wrangler.jsonc` の値にする。

## デプロイのトークン

ワークフローは、environment のシークレットにある Cloudflare のトークンとアカウント ID でデプロイする。
本番のデプロイは environment `weather-production` の、プレビューは environment `weather-preview` のシークレットを使う。
本番の environment は、デプロイの一覧と履歴がアプリごとに分かれるよう、portfolio と分けている。
プレビューの environment も、portfolio と分けている。
プレビューが同じ environment だと、後から成功したデプロイが、前のデプロイを inactive にする（[`auto_inactive`](https://docs.github.com/en/rest/deployments/statuses#create-a-deployment-status)）。
そのままでは、同じ PR に片方の URL しか残らない。
どちらの environment にも、次の 2 つを登録する。

- `CLOUDFLARE_API_TOKEN`: デプロイする Worker だけに `Editor` を付けた、アカウントの API トークン
- `CLOUDFLARE_ACCOUNT_ID`: Cloudflare のアカウント ID。`terraform.tfvars` の `cloudflare_account_id` と同じ値

権限ポリシーは、次のとおりにする。

- 範囲:「Specified Workers」
- Worker: [`weather/wrangler.jsonc`](../weather/wrangler.jsonc) で `name` に書いたもの。 environment `weather-production` のトークンは portfolio の本番と同じものなので、portfolio の Worker に並べて足す。 environment `weather-preview` のトークンには、weather の Worker だけを選ぶ
- 役割: `Editor`

選べるのは今ある Worker だけなので、Worker を Terraform で作ってから足す。
トークンを作る場所と、`Editor` でできることは、[portfolio](portfolio.md) にある。

本番のトークンは、`portfolio-production` と `weather-production` の両方に同じ値を登録する。
登録した値は GitHub から読み出せないため、控えがなければトークンを作り直し、両方に登録し直す。

environment は、[`github-setup.md`](github-setup.md) にある「GitHub の設定を定義に合わせる」の手順で作っておく。 environment がないと、シークレットを登録できない。
次のコマンドを 1 つずつ実行し、値を求められたら貼り付ける。

```bash
gh secret set CLOUDFLARE_API_TOKEN --env weather-production
gh secret set CLOUDFLARE_ACCOUNT_ID --env weather-production
```

プレビューのシークレットも、同じように登録する。

```bash
gh secret set CLOUDFLARE_API_TOKEN --env weather-preview
gh secret set CLOUDFLARE_ACCOUNT_ID --env weather-preview
```

## PR のプレビュー

PR に `weather-preview` のラベルを付けると、ワークフローが PR の Worker をプレビューとしてデプロイする。
ラベルは portfolio のプレビューと分けている。
デプロイし直すとき・消すとき・フォークからの PR の扱いは、portfolio のプレビューと同じになる。
プレビューのしくみと、ラベルを付けるときの注意は、[portfolio](portfolio.md) にある。

- URL は `https://<プレビューの名前>-weather.<アカウントのサブドメイン>.workers.dev` になる。プレビューの名前は `pr-<PR の番号>`
- PR の画面にあるデプロイ（environment は `weather-preview`）から、東京都の画像を開ける。ほかの都道府県は、URL のパスを書き換えて開く

プレビューの URL は、`preview_urls` を有効にした `wrangler.jsonc` で本番へデプロイしたあとでできる。 `preview_urls` を有効にすると、本番のバージョンごとに付く URL（Version URLs）も workers.dev で開ける。

## 画像に描くもの

- 空: 天気と、日本時間の時間帯（朝・昼・夕方・夜）に合わせて描く
- 一言: 天気と時間帯の組み合わせごとに、1 つずつ決めてある
- 右下の文字: 場所と、日本時間で今日の最高気温・最低気温

時間帯の区切りと一言は、`image.ts` にある。
予報を読めないときは、太陽・月・星を描かず、一言も天気に触れない。
晴れの夜は、時刻から求めた満ち欠けに合わせて月を描く。
光っている面が狭いほど、まわりの光を弱める。
満ち欠けは平均の周期で数える。
国立天文台による 2026 年の朔弦望と比べ、最大で 16 時間ほどずれる。

## 天気予報の取り方

天気と気温は、気象庁の XML 電文にある [府県天気予報](https://xml.kishou.go.jp/xmlpull.html) から読む。
府県天気予報は、5:00・11:00・17:00 に、予報区ごとの電文で発表される。 予報区はおおむね都府県と同じで、北海道と沖縄県は複数に分かれている。
画像を描くときは、その都道府県を受け持つ予報区の電文を一覧から選び、次の値を読む。

- 天気: 最新の電文にある、都道府県庁の所在地を含む地域の天気を 3 時間ごとに区切ったもの。晴れ・くもり・雨・雨または雪・雪のどれでもない天気は、予報を読めないときと同じに扱う
- 気温: 都道府県庁の所在地にある地点で予報された、朝の最低気温と日中の最高気温。日本時間で今日の値を使う

北海道は札幌を、沖縄県は那覇を含む予報区の電文を使う。

気象庁の電文では、今日の最低気温は前日の発表にしかなく、17:00 の発表には今日の気温がどちらもない。 2026 年 12 月 14 日と 15 日に発表された電文で、47 都道府県すべての地点について確認した。
最高気温は、当日 11:00 の発表で変わることがある。 2026 年 12 月 15 日、東京では 11:00 の発表で最高気温が 10℃ から 11℃ に上がった。

そのため、気温は電文を新しいものから順に読み、今日の最低気温と最高気温がそろうまで前の電文をさかのぼる。
どちらも、いちばん新しい電文にある値を使う。
電文から読めなかった気温は「—」にし、どちらも読めなければ場所だけを書く。

一覧から取り出した電文の URL と、電文を Cloudflare の Cache API に残し、気象庁から何度も取得しない。 一覧はすべての予報区で共通なので、どの都道府県の画像を描くときも、残した URL から選ぶ。
残す時間と、気象庁の応答を待つ時間の上限は、`weather.ts` にある。
天気予報を取得できないときも、画像は時間帯だけで描いて返す。

## 出典の書き方

天気予報は加工して使うため、気象庁の [利用ルール](https://www.jma.go.jp/jma/kishou/info/coment.html) に従い、[`README.md`](../README.md) に出典と加工した旨を書く。
気象庁から取得する情報を増やすときは、[`README.md`](../README.md) の出典も合わせて直す。

## 検査とテスト

PR では、[検査のワークフロー](../.github/workflows/weather-check.yml) が、整形・lint・型・Knip・テスト・ビルド・ブラウザでの描かれ方を検査する。
検査が読むファイルを変えていない PR では飛ばされる。飛ばすしくみは、[CI](ci.md) にある。
検査は、weather の Dev Container と同じイメージで動かす。
検査に使うスクリプトは、[`weather/package.json`](../weather/package.json) にある。 Dev Container のなかで同じものを実行すれば、push する前に結果を確認できる。

テストは [`weather/src/`](../weather/src/) にある `*.test.ts` のファイル。 Vitest を使い、Workers のランタイムで動かす。
気象庁には問い合わせず、Cloudflare の [手順](https://developers.cloudflare.com/workers/testing/vitest-integration/mock-outbound-requests/) に従って MSW で `fetch` を差し替え、テストごとに決めた電文を返す。
応答を決めていないリクエストは、気象庁へ送らず、500 の応答を返す。
テストでは、次のことを確認する。

- 天気と時間帯で決まる一言と、場所・気温の書き方
- 天気と時間帯ごとに描く、太陽・月・星・雲・雨・雪
- 時刻から求める月の満ち欠けと、満ち欠けごとに描く月の形
- 画像を返すときのヘッダーと、画像のないパス（どの都道府県でもない名前を含む）やメソッドへの応答
- 47 都道府県を名前で選べることと、天気を読む地域が電文を出す予報区のなかにあること
- 電文の一覧から選ぶ電文と、電文から読む天気・気温
- 都道府県ごとに、受け持つ予報区の電文から読むこと
- 気象庁に届かないときと、届かなくなったあとも、残した予報で描くこと

URL ごとの振り分けだけは、[`weather/integration/`](../weather/integration/) にあるテストで確認する。 wrangler に付属するサーバーを Node.js で動かし、画像の URL では Worker が動き、ほかの URL には静的な 404 のページが返ることを確認する。

## ブラウザでの描かれ方を検査する

画像は SVG で、同じ SVG でもブラウザや埋め込み方で描かれ方が変わる。
そのため、Playwright でデスクトップとスマートフォンのブラウザに描かせ、撮った画面を比べる。
テストは [`weather/e2e/`](../weather/e2e/) にある。
比べる画像はリポジトリに置かず、検査のたびに撮る。

- 描く場面は、天気と時間帯の組み合わせすべて。時刻と気温は決めた値にする。Worker は起動せず、気象庁にも問い合わせない
- 雲・雨・雪・星の動きは、テストが SVG に足すスタイルで止めて撮る
- `test:embed`: SVG をインラインで描いた画面と、`img` で埋め込んだ画面を、同じブラウザで比べる。README は `img` で埋め込む。文字も比べ、縮めずに端末の解像度で撮る
- `test:embed` は、違う画素が少しだけなら同じとみなす。WebKit は、ぼやけていなくても数画素だけ違えて描くため
- `test:visual`: Chromium で撮った画面を基準にして、ほかのブラウザで撮った画面と比べる。字形の細部はブラウザごとに違うため、文字は消して撮り、空の絵だけを比べる
- `test:visual` も、違う画素の割合が小さければ同じとみなす。ブラウザごとに、雪やみぞれを数画素だけ違えて描くため
- 違うと PR の検査が失敗し、差分の画像を見るためのレポートを成果物（artifact）に上げる。成果物の名前は `playwright-embed-report` と `playwright-visual-report`

ブラウザは、テストを動かす weather のコンテナではなく、[`compose.yaml`](../compose.yaml) にある `weather-playwright` のサービスで動かす。
このサービスは Playwright の公式イメージを使い、イメージの版は Renovate が `@playwright/test` と同じ PR で上げる。
手元で検査するときは、CI と同じく、先にこのサービスを起動しておく。

```bash
docker compose up --detach --wait weather-playwright
docker compose run --rm weather pnpm test:embed
docker compose run --rm weather pnpm test:visual
```

## portfolio から写した設定

oxlint・Knip・wrangler・pnpm の設定と、Dev Container・Terraform の定義は、portfolio のものを写し、weather で使わないものを除いた。 Playwright の設定も、同じように写した。 portfolio と weather のどちらかをなくしても、もう一方が動くよう、ルートにまとめず別々に持つ。 oxlint のプラグインは、設定ファイルのあるディレクトリから探されるため、ルートにまとめると、アプリごとの `node_modules` にあるプラグインを読めない。 jscpd は portfolio と weather を分けて検査するため、あいだにある重複は報告しない。分け方は [CI](ci.md) にある。

## pnpm の版

pnpm の版は [weather の Dockerfile](../.devcontainer/weather/Dockerfile) と [`weather/package.json`](../weather/package.json) の両方に書き、Renovate が同じ PR で両方を更新する。
