# portfolio

## 概要

[`portfolio/`](../portfolio/) のサイトは、Cloudflare Workers で公開する。
本番の URL は自分のドメインだけにし、workers.dev にある本番の URL は使わない。 PR の変更は、ラベルを付けると、PR ごとのプレビューとして workers.dev の URL で開ける。

- [`portfolio/terraform/`](../portfolio/terraform/): Worker・公開するドメイン・www からのリダイレクトを Terraform で作る
- [デプロイのワークフロー](../.github/workflows/portfolio-deploy.yml): サイトをビルドし、wrangler で Worker にデプロイする
- [プレビューのワークフロー](../.github/workflows/portfolio-preview.yml): ラベルを付けた PR のサイトを、PR ごとのプレビューとしてデプロイする
- [`portfolio/wrangler.jsonc`](../portfolio/wrangler.jsonc): デプロイのたびに wrangler が当てる、Worker の設定

main に `portfolio/` の変更が入ると、ワークフローがデプロイする。 `portfolio/terraform/` だけの変更では、デプロイしない。 Actions の画面から、手動でも動かせる。
手動で動かすときは、main を選ぶ。
デプロイに使う environment `production` は、main からしかデプロイできない。

## 初めて公開する

デプロイしたことのない Worker には、ドメインを付けられない（Cloudflare の API がエラーコード 100124 を返す）。
そのため、Terraform で Worker だけを作ってワークフローでデプロイし、そのあとドメインを付ける。

1. 「Terraform を実行する」の手順で、`terraform apply -target=cloudflare_worker.portfolio` を実行し、Worker だけを作る
2. 「デプロイのシークレットを登録する」の手順で、environment にシークレットを登録する
3. デプロイのワークフローを、Actions の画面から手動で動かす
4. もう一度 `terraform apply` を実行して、ドメインを付ける

## Terraform を実行する

Terraform は、infra の Dev Container 内で、[`portfolio/terraform/`](../portfolio/terraform/) に移ってから実行する。 portfolio の Dev Container には、認証情報を渡さないため。 OCI と Cloudflare の認証情報を渡す方法は、[n8n](n8n.md) の「Terraform を実行する準備」と同じ。

Cloudflare のトークンは、[n8n](n8n.md) の「Terraform を実行する準備」にある手順で作り、次の権限を付ける。 n8n と同じトークンを使うときは、この権限を足す。

| 範囲           | 権限              | アクセス |
| -------------- | ----------------- | -------- |
| アカウント     | `Workers Scripts` | `Edit`   |
| 公開するゾーン | `DNS`             | `Edit`   |
| 公開するゾーン | `Single Redirect` | `Edit`   |

state は、n8n と同じ OCI Object Storage のバケット `terraform-state` に、n8n とは別の key で置く。 backend の namespace と変数の値は、テナンシやアカウントを特定できるため、git で管理しないファイルに書く。

1. [`backend.tfbackend.example`](../portfolio/terraform/backend.tfbackend.example) を `backend.tfbackend` にコピーし、namespace を書き換える
2. [`terraform.tfvars.example`](../portfolio/terraform/terraform.tfvars.example) を `terraform.tfvars` にコピーし、値を書き換える。値の意味は [`variables.tf`](../portfolio/terraform/variables.tf) にある
3. `terraform init -backend-config=backend.tfbackend` で初期化してから、`terraform apply` で作る

ゾーンにリダイレクトのルールセット（`http_request_dynamic_redirect` にある入口のルールセット）がすでにあると、作れずに失敗する。
そのときは、apply の前に `terraform import cloudflare_ruleset.redirects zones/<ゾーン ID>/<ルールセット ID>` で取り込む。
ルールセットの ID は、Cloudflare API の「Get a zone entry point ruleset」で調べる。
取り込むルールセットの名前は、[`redirect.tf`](../portfolio/terraform/redirect.tf) の `name` と同じにする。違うと作り直しになる。

Terraform は Worker の入れ物・ドメイン・www からのリダイレクトを管理し、コードはワークフローがデプロイする。 `www.<ホスト名>` への要求は、パスとクエリを保ったまま、`https://<ホスト名>` へ 301 でリダイレクトする。 Worker とドメインは、消すか作り直すことのないよう、[`workers.tf`](../portfolio/terraform/workers.tf) で `prevent_destroy` を付けている。 `hostname` や `cloudflare_zone_id` を変えるときと、Worker を消すときは、先に `prevent_destroy` を外す。 workers.dev・プレビューの URL と observability は、デプロイのたびに wrangler が `wrangler.jsonc` の値にする。

## デプロイのシークレットを登録する

ワークフローは、environment のシークレットにある Cloudflare のトークンとアカウント ID でデプロイする。
本番のデプロイは environment `production` の、プレビューは environment `preview` のシークレットを使う。
どちらの environment にも、次の 2 つを登録する。

- `CLOUDFLARE_API_TOKEN`: デプロイする Worker だけに `Editor` を付けた、アカウントの API トークン
- `CLOUDFLARE_ACCOUNT_ID`: Cloudflare のアカウント ID。`terraform.tfvars` の `cloudflare_account_id` と同じ値

トークンは Terraform のものと分け、デプロイに要る権限だけを付ける。
作る場所は、Cloudflare の「Manage Account」→「Account API Tokens」になる。
アカウントが持つトークンのため、CI/CD に向く。
権限ポリシーは、次の 1 つだけにする。

- 範囲:「Specified Workers」
- Worker: [`wrangler.jsonc`](../portfolio/wrangler.jsonc) で `name` に書いたもの
- 役割: `Editor`

`Editor` は、選んだ Worker の更新とデプロイに限られる。 Worker は作れず、消せず、選んでいない Worker にも触れられない。
選べるのは、今ある Worker だけになる。
そのため、Worker は Terraform で作ってから、トークンを作る。
ルートやカスタムドメインを変えるデプロイだと、`Editor` だけでは足りない。
ドメインは Terraform が管理する。
根拠は Cloudflare の [Account API tokens](https://developers.cloudflare.com/fundamentals/api/get-started/account-owned-tokens/) と [Workers roles and permissions](https://developers.cloudflare.com/workers/authorization/workers/) にある。

environment は、[`github-setup.md`](github-setup.md) にある「GitHub の設定を定義に合わせる」の手順で作っておく。 environment がないと、シークレットを登録できない。
次のコマンドを 1 つずつ実行し、値を求められたら貼り付ける。

```bash
gh secret set CLOUDFLARE_API_TOKEN --env production
gh secret set CLOUDFLARE_ACCOUNT_ID --env production
gh secret set CLOUDFLARE_API_TOKEN --env preview
gh secret set CLOUDFLARE_ACCOUNT_ID --env preview
```

## PR のプレビュー

PR に `preview` のラベルを付けると、ワークフローが PR のサイトをプレビューとしてデプロイする。
プレビューには、Cloudflare Workers の [Previews](https://developers.cloudflare.com/workers/previews/) を使う。 wrangler では open beta の機能で、本番とは別の環境として PR ごとに作られる。

- URL は `https://<プレビューの名前>-<Worker の名前>.<アカウントのサブドメイン>.workers.dev` になる。プレビューの名前は `pr-<PR の番号>`
- URL は、PR の画面にあるデプロイ（environment は `preview`）から開ける
- ラベルを付けたあとは、push するたびにデプロイし直す
- ラベルを外すか PR を閉じると、プレビューを消す。プレビューのないとき（デプロイが途中で止まった PR など）は、ジョブを失敗させずに終える
- プレビューを消すと、その PR のデプロイを inactive にする
- フォークからの PR には、シークレットが渡らないため、デプロイしない
- URL を知っていれば、誰でも開ける。workers.dev の URL には、Cloudflare が `X-Robots-Tag: noindex` を付ける

ラベルを付けた PR では、PR のコードと依存のパッケージを、本番と同じ権限のトークンを渡すジョブで動かす。
このトークンは本番の Worker を書き換えられるので、中身を確認した PR にだけラベルを付ける。

プレビューの URL は、`preview_urls` を有効にした `wrangler.jsonc` で本番へデプロイしたあとでできる。 `preview_urls` を有効にすると、本番のバージョンごとに付く URL（Version URLs）も workers.dev で開ける。
