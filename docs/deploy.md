# サイトの公開

## 概要

[`portfolio/`](../portfolio/) のサイトは、Cloudflare Workers で公開する。
公開する URL は自分のドメインだけにし、workers.dev とプレビューの URL は使わない。

- [`portfolio/terraform/`](../portfolio/terraform/): Worker・公開するドメイン・www からのリダイレクトを Terraform で作る
- [デプロイのワークフロー](../.github/workflows/portfolio-deploy.yml): サイトをビルドし、wrangler で Worker にデプロイする
- [`portfolio/wrangler.jsonc`](../portfolio/wrangler.jsonc): デプロイのたびに wrangler が当てる、Worker の設定

main に `portfolio/` の変更が入ると、ワークフローがデプロイする。
`portfolio/terraform/` だけの変更では、デプロイしない。
Actions の画面から、手動でも動かせる。

## 初めて公開する

デプロイしたことのない Worker には、ドメインを付けられない（Cloudflare の API がエラーコード 100124 を返す）。
そのため、Terraform で Worker だけを作ってワークフローでデプロイし、そのあとドメインを付ける。

1. 「Terraform を実行する」の手順で、`terraform apply -target=cloudflare_worker.portfolio` を実行し、Worker だけを作る
2. 「デプロイのシークレットを登録する」の手順で、リポジトリにシークレットを登録する
3. デプロイのワークフローを、Actions の画面から手動で動かす
4. もう一度 `terraform apply` を実行し、ドメインを付ける

## Terraform を実行する

Terraform は、portfolio の Dev Container のなかで、[`portfolio/terraform/`](../portfolio/terraform/) に移ってから実行する。
OCI と Cloudflare の認証情報の渡し方は、[インフラ](infra.md) の「Terraform を実行する準備」と同じ。

Cloudflare のトークンには、次の権限が要る。
infra と同じトークンを使うときは、この権限を足す。

| 範囲           | 権限              | アクセス |
| -------------- | ----------------- | -------- |
| アカウント     | `Workers Scripts` | `Write`  |
| 公開するゾーン | `DNS`             | `Write`  |
| 公開するゾーン | `Single Redirect` | `Write`  |

state は、infra と同じ OCI Object Storage のバケット `terraform-state` に、infra とは別の key で置く。
backend の namespace と変数の値は、テナンシやアカウントを特定できるため、git の管理外のファイルに書く。

1. [`backend.tfbackend.example`](../portfolio/terraform/backend.tfbackend.example) を `backend.tfbackend` にコピーし、namespace を書き換える
2. [`terraform.tfvars.example`](../portfolio/terraform/terraform.tfvars.example) を `terraform.tfvars` にコピーし、値を書き換える。値の意味は [`variables.tf`](../portfolio/terraform/variables.tf) にある
3. `terraform init -backend-config=backend.tfbackend` で初期化し、`terraform apply` で作る

ゾーンにリダイレクトのルールセット（`http_request_dynamic_redirect` の入口のルールセット）がすでにあると、作れずに失敗する。
そのときは、apply の前に `terraform import cloudflare_ruleset.redirects zones/<ゾーン ID>/<ルールセット ID>` で取り込む。
ルールセットの ID は、Cloudflare の API の「Get a zone entry point ruleset」で調べる。
取り込むルールセットの名前は、[`redirect.tf`](../portfolio/terraform/redirect.tf) の `name` と同じにする。違うと作り直しになる。

Terraform は Worker の入れ物・ドメイン・www からのリダイレクトを管理し、コードはワークフローがデプロイする。
`www.<ホスト名>` への要求は、パスとクエリを保ったまま、`https://<ホスト名>` へ 301 でリダイレクトする。
Worker とドメインは、消したり作り直したりしないよう、[`workers.tf`](../portfolio/terraform/workers.tf) で `prevent_destroy` を付けている。
`hostname` や `cloudflare_zone_id` を変えるときと、Worker を消すときは、先に `prevent_destroy` を外す。
workers.dev・プレビューの URL と observability は、デプロイのたびに wrangler が `wrangler.jsonc` の値にする。

## デプロイのシークレットを登録する

ワークフローは、リポジトリのシークレットにある Cloudflare のトークンとアカウント ID でデプロイする。
GitHub のリポジトリの設定で、次の 2 つを登録する。

- `CLOUDFLARE_API_TOKEN`: アカウントの `Workers Scripts` に `Write` の権限があるトークン
- `CLOUDFLARE_ACCOUNT_ID`: Cloudflare のアカウント ID。`terraform.tfvars` の `cloudflare_account_id` と同じ値

トークンは Terraform のものと分け、デプロイに要る権限だけを付ける。
