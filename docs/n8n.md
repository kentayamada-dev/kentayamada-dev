# n8n

## 概要

[`n8n/`](../n8n/) では、n8n を Oracle Cloud Infrastructure（OCI）の Ampere A1 インスタンスで動かすためのインフラを管理する。

- [`n8n/terraform/`](../n8n/terraform/): OCI のネットワーク・インスタンス・ブロックボリュームと、Cloudflare Tunnel・Access を Terraform で管理する
- [`n8n/compose.yml`](../n8n/compose.yml): サーバーで n8n と cloudflared を動かす
- [`n8n/scripts/`](../n8n/scripts/): サーバーを準備するスクリプト
- [`n8n/workflows/`](../n8n/workflows/): n8n のワークフローを書き出したバックアップ

n8n は Cloudflare Tunnel で公開し、許可したメールアドレスの人だけを Cloudflare Access で通す。
インスタンスは受信のポートを開けず、OCI コンソールのシリアル・コンソールだけで接続する。 n8n のデータはブロックボリュームに置くため、インスタンスを作り直しても残る。

## Terraform を実行する準備

Terraform は、infra の Dev Container 内で、[`n8n/terraform/`](../n8n/terraform/) に移ってから実行する。 Dev Container の開き方は [`Makefile`](../Makefile) にある。

### 認証情報

OCI の provider と backend は、`~/.oci/config` の API キーで認証する。

- ホストの `~/.oci` を、infra の Dev Container に読み取り専用でマウントする
- `~/.oci/config` の `key_file` は、`~/.oci/` から始まる形で書く。ホストの絶対パスで書くと、コンテナのなかで鍵を読めない

Cloudflare の provider は、環境変数 `CLOUDFLARE_API_TOKEN` のトークンを使う。

- トークンは、Cloudflare のダッシュボードで「My Profile」→「API Tokens」を開き、テンプレートを使わずに作る。手順は Cloudflare の [Create API token](https://developers.cloudflare.com/fundamentals/api/get-started/create-token/) にある
- ホストの `CLOUDFLARE_API_TOKEN` を、infra の Dev Container に渡す。渡っていなければ、コンテナの端末で `export` する

どちらの認証情報も、infra の Dev Container だけが読む [`.devcontainer/compose.credentials.yaml`](../.devcontainer/compose.credentials.yaml) で渡す。
そのため、portfolio の Dev Container と、Dev Container の外で `docker compose run` を実行したコンテナには、渡らない。

トークンには、次の権限が要る。
アカウントの権限とゾーンの権限は、別々のポリシーに入れる。

| 範囲         | 権限                                    | アクセス |
| ------------ | --------------------------------------- | -------- |
| アカウント   | `Cloudflare One Connector: cloudflared` | `Edit`   |
| アカウント   | `Access: Apps and Policies`             | `Edit`   |
| n8n のゾーン | `DNS`                                   | `Edit`   |

### backend と変数

state は、OCI Object Storage のバケット `terraform-state` に置く。
バケットは Terraform で管理しないため、バージョニングを有効にした非公開のバケットを、先に作る。

backend の namespace と変数の値は、テナンシやアカウントを特定できるため、git で管理しないファイルに書く。

1. [`backend.tfbackend.example`](../n8n/terraform/backend.tfbackend.example) を `backend.tfbackend` にコピーし、namespace を書き換える
2. [`terraform.tfvars.example`](../n8n/terraform/terraform.tfvars.example) を `terraform.tfvars` にコピーし、値を書き換える。値の意味は [`variables.tf`](../n8n/terraform/variables.tf) にある
3. `terraform init -backend-config=backend.tfbackend` で初期化する

シリアル・コンソールのパスワードハッシュ（`console_password_hash`）は、infra のコンテナで作る。 macOS に入っている `openssl` は LibreSSL で、SHA-512 のハッシュを作る `-6` に対応していないため。
パスワードを入れると表示される、`$6$` で始まる文字列を書く。

```bash
docker compose run --rm infra openssl passwd -6
```

`terraform init` は、[`.terraform.lock.hcl`](../n8n/terraform/.terraform.lock.hcl) にないプラットフォームのハッシュを足す。 infra の Dev Container で初めて実行して差分が出たら、コミットする。

## サーバーを準備する

`terraform apply` でインスタンスを作ったら、次の手順で n8n を起動する。

1. OCI コンソールのシリアル・コンソールから、`ubuntu` ユーザーでログインする
2. `sudo` を付けずに `~/kentayamada-dev/n8n/scripts/setup-server.sh` を実行する
3. n8n の画面で、オーナーと認証情報を作る。認証情報は、名前と種類を前と同じにする
4. `~/kentayamada-dev/n8n/scripts/import-workflows.sh` でワークフローを取り込み、画面で認証情報のつながりを確認してから有効にする

[`setup-server.sh`](../n8n/scripts/setup-server.sh) は、次の順に進める。途中で止まったら、原因を直してもう一度実行する。

1. 初回起動の設定（[`setup-instance.sh`](../n8n/terraform/setup-instance.sh)）が終わるのを待つ。この設定は、Docker を入れて、このリポジトリを `~/kentayamada-dev` に取得する。最後まで進んだが問題があったときは、続けるかを聞く
2. ブロックボリュームを `/srv/n8n` にマウントする。ボリュームが空のときだけフォーマットし、データがあればそのまま使う
3. `.env` がなければ、値を聞いて作る。`CF_TUNNEL_TOKEN` の値は、infra の Dev Container で `terraform output -raw cloudflare_tunnel_token` を実行して取り出す
4. n8n と cloudflared を起動する

`.env` を作り直すときは、`~/kentayamada-dev/n8n/scripts/create-env.sh` を実行する。 `import-workflows.sh` は、同じ ID のワークフローを上書きして、取り込んだワークフローをすべて無効にする。

## インスタンスを作り直す

インスタンスとブロックボリュームは、`prevent_destroy` で削除を禁止している。 OS のイメージを変えるときなど、インスタンスを作り直すときは、次の手順にする。

1. [`compute.tf`](../n8n/terraform/compute.tf) にあるインスタンスの `prevent_destroy` を、いったん `false` にする（コミットしない）
2. `terraform apply -replace=oci_core_instance.n8n` を実行する。ブロックボリュームは残り、新しいインスタンスに付け直される
3. `prevent_destroy` を `true` に戻す
4. 「サーバーを準備する」の手順で n8n を起動する。データはブロックボリュームに残っているため、ワークフローの取り込みは要らない

手順 2 で A1 の空きがない（Out of host capacity）か、ボリュームが上限に達した（LimitExceeded）というエラーになったら、時間をおいてやり直す。

## n8n と cloudflared を更新する

n8n・cloudflared の版は [`n8n/compose.yml`](../n8n/compose.yml) で固定し、ほかの依存と同じく Renovate が更新する。
サーバーには自動では反映しないため、main に入ったら次の手順で反映する。

1. サーバーの `~/kentayamada-dev` で `git pull` する
2. `n8n/` で `sudo docker compose up -d` を実行する

n8n の版は下げない。新しい版がデータベースの形を変えると、古い版で動くとは限らない。

cloudflared の年が変わる更新（major）は、自動マージの対象外なので、Renovate の PR を手動でマージする。
最新版から 1 年より古い版は、サポートされない（[Cloudflare のドキュメント](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/#deprecated-releases)）。

OS のパッケージは自動では更新しない。サーバーで `sudo apt upgrade` を実行する。

## 暗号化キーを控える

n8n は、認証情報の暗号化に使うキーを初回起動で作り、ブロックボリュームに保存する。
ボリュームを失うと認証情報を復号できなくなるため、キーは控えておく。
キーは、サーバーの `n8n/` で `sudo docker compose exec n8n cat /home/node/.n8n/config` を実行すると表示される。

## ワークフローのバックアップ

n8n の「ワークフローバックアップ」が、毎日 n8n のワークフローを [`n8n/workflows/`](../n8n/workflows/) と比べる。
変更があれば `chore/n8n-workflows` ブランチにコミットし、main への PR を作る。

- PR を開いているあいだは、同じブランチにコミットを足す。マージすると、次の変更で新しい PR を作る
- PR を作ったら、「PR にラベルを付ける」ノードが `n8n` のラベルを付ける。ラベルの名前を変えるときは、[`.github/settings/labels.json`](../.github/settings/labels.json) とそのノードの両方を直す
- 認証情報「GitHub account」のトークンには、このリポジトリの内容と PR を書き込む権限が要る
- ファイルは n8n が書き出す形のまま置く。そのため、整形・コードの重複・リンク切れを検査する対象から外している

ワークフローを取り込む前に、開いているバックアップの PR をマージし、サーバーで `git pull` する。
マージしていない変更は main にないため、古いワークフローで上書きしてしまう。

## Renovate を起動する

n8n にある「依存関係の更新」が、[Renovate のワークフロー](../.github/workflows/renovate.yml) を手動実行（`workflow_dispatch`）で起動する。 GitHub Actions の定期実行は使わないため、n8n が止まっているあいだは、脆弱性を直す PR も含めて Renovate の更新が止まる。

起動する時刻は、次を満たすようにする。

- 1 日に何度も起動する。自動マージは Renovate の実行ごとに 1 件ずつ進むため。進み方は [CI](ci.md) にある
- [Renovate の設定](../.github/renovate.json5) で時間帯を絞って PR を作る更新は、その時間帯に起動したときだけ PR ができる。1 回の失敗で取りこぼさないよう、時間帯ごとに何回か起動する

起動の設定は、次のようにする。

- 認証情報は「GitHub account」を使う。トークンには、このリポジトリの Actions を書き込む権限も要る
- 起動が失敗したら知らせるよう、ワークフローの設定で、エラーのときに動かすワークフローとして「エラー通知」を選ぶ

## Webhook を Access の外に出す

Slack のように Cloudflare にログインできないサービスからの Webhook は、Access を通さずに受ける。
通すパスは、[`cloudflare.tf`](../n8n/terraform/cloudflare.tf) の `public_webhook_paths` に書く。

- パスは `/webhook/<webhookId>/webhook` の形で、`webhookId` はワークフローの JSON にある
- ワークフローを作り直して `webhookId` が変わったら、`public_webhook_paths` も直す
- n8n にある Slack の認証情報に、Slack アプリの Signing Secret を入れる。入れないと、誰の POST でも通る
