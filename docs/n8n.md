# n8n

## 概要

n8n は、Oracle Cloud Infrastructure（OCI）の Ampere A1 インスタンスで動かす。 インフラとサーバーの設定は、次の場所で管理する。

- [`infra/n8n/`](../infra/n8n/): OCI のネットワーク・インスタンス・ブロックボリュームと、Cloudflare Tunnel・Access を Terraform で管理する
- [`n8n/compose.yml`](../n8n/compose.yml): サーバーで n8n と cloudflared を動かす
- [`n8n/scripts/`](../n8n/scripts/): サーバーを準備するスクリプト
- [`n8n/workflows/`](../n8n/workflows/): n8n のワークフローを書き出したバックアップ

n8n は Cloudflare Tunnel で公開し、許可したメールアドレスの人だけを Cloudflare Access で通す。
インスタンスは受信のポートを開けず、OCI コンソールのシリアル・コンソールだけで接続する。 n8n のデータはブロックボリュームに置くため、インスタンスを作り直しても残る。

## Terraform を実行する準備

Terraform は、infra の Dev Container 内で、[`infra/n8n/`](../infra/n8n/) に移ってから実行する。 認証情報と state のバケットを用意する手順は、[infra](infra.md) にある。

backend の namespace と変数の値は、テナンシやアカウントを特定できるため、git で管理しないファイルに書く。

1. [`backend.tfbackend.example`](../infra/n8n/backend.tfbackend.example) を `backend.tfbackend` にコピーし、namespace を書き換える
2. [`terraform.tfvars.example`](../infra/n8n/terraform.tfvars.example) を `terraform.tfvars` にコピーし、値を書き換える。値の意味は [`variables.tf`](../infra/n8n/variables.tf) にある
3. `terraform init -backend-config=oci.json -backend-config=backend.tfbackend` で初期化する

シリアル・コンソールのパスワードハッシュ（`console_password_hash`）は、infra のコンテナで作る。 macOS に入っている `openssl` は LibreSSL で、SHA-512 のハッシュを作る `-6` に対応していないため。
パスワードを入れると表示される、`$6$` で始まる文字列を書く。

```bash
docker compose run --rm infra openssl passwd -6
```

## サーバーを準備する

`terraform apply` でインスタンスを作ったら、次の手順で n8n を起動する。

1. OCI コンソールのシリアル・コンソールから、`ubuntu` ユーザーでログインする
2. `sudo` を付けずに `~/kentayamada-dev/n8n/scripts/setup-server.sh` を実行する
3. n8n の画面で、オーナーと認証情報を作る。認証情報は、名前と種類を前と同じにする
4. `~/kentayamada-dev/n8n/scripts/import-workflows.sh` でワークフローを取り込み、画面で認証情報のつながりを確認してから有効にする

[`setup-server.sh`](../n8n/scripts/setup-server.sh) は、次の順に進める。途中で止まったら、原因を直してもう一度実行する。

1. 初回起動の設定（[`setup-instance.sh`](../infra/n8n/setup-instance.sh)）が終わるのを待つ。この設定は、Docker を入れて、このリポジトリを `~/kentayamada-dev` に取得する。最後まで進んだが問題があったときは、続けるかを聞く
2. ブロックボリュームを `/srv/n8n` にマウントする。ボリュームが空のときだけフォーマットし、データがあればそのまま使う
3. `.env` がなければ、値を聞いて作る。`CF_TUNNEL_TOKEN` の値は、infra の Dev Container で `terraform output -raw cloudflare_tunnel_token` を実行して取り出す
4. n8n と cloudflared を起動する

`.env` を作り直すときは、`~/kentayamada-dev/n8n/scripts/create-env.sh` を実行する。 `import-workflows.sh` は、同じ ID のワークフローを上書きして、取り込んだワークフローをすべて無効にする。

## インスタンスを作り直す

インスタンスとブロックボリュームは、`prevent_destroy` で削除を禁止している。 OS のイメージを変えるときなど、インスタンスを作り直すときは、次の手順にする。

1. [`compute.tf`](../infra/n8n/compute.tf) にあるインスタンスの `prevent_destroy` を、いったん `false` にする（コミットしない）
2. `terraform apply -replace=oci_core_instance.n8n` を実行する。ブロックボリュームは残り、新しいインスタンスに付け直される
3. `prevent_destroy` を `true` に戻す
4. 「サーバーを準備する」の手順で n8n を起動する。データはブロックボリュームに残っているため、ワークフローの取り込みは要らない

手順 2 で A1 の空きがない（Out of host capacity）か、ボリュームが上限に達した（LimitExceeded）というエラーになったら、時間をおいてやり直す。

## n8n と cloudflared を更新する

n8n・cloudflared の版は [`n8n/compose.yml`](../n8n/compose.yml) で固定し、ほかの依存と同じく Renovate が更新する。
サーバーには自動では反映しないため、main に入ったら次の手順で反映する。 n8n の major 更新は、代わりに「n8n の major 更新を反映する」の手順で進める。

1. サーバーの `~/kentayamada-dev` で `git pull` する
2. `n8n/` で `sudo docker compose up -d` を実行する

n8n の版だけを下げない。新しい版がデータベースの形を変えると、古い版で動くとは限らない。
戻すときは、「n8n を元の版に戻す」の手順でデータも戻す。

n8n の minor 更新は、自動マージしない。 n8n の新しい minor は、まず試験公開として出る。安定版かを確認してから、Renovate の PR を手動でマージする。 [GitHub のリリース](https://github.com/n8n-io/n8n/releases) で Pre-release と付いた版は、まだ安定版ではない。待てば、Renovate が PR をあとの版に更新する。

cloudflared の年が変わる更新（major）は、自動マージの対象外なので、Renovate の PR を手動でマージする。
最新版から 1 年より古い版は、サポートされない（[Cloudflare のドキュメント](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/#deprecated-releases)）。

## n8n の major 更新を反映する

データベースの形が大きく変わるため、データをコピーしてから反映する。 n8n も [公式ガイド](https://docs.n8n.io/deploy/host-n8n/keep-n8n-running/backup-and-restore) で、更新する前に完全なバックアップを取るよう勧めている。 SQLite のデータベース・暗号化キー・ファイルは、すべて `/srv/n8n/data` に入っている。

反映する前に、次を確認する。

- PR のコメントを読み、上げる前の作業があれば済ませる
- `sudo docker compose images n8n` で、いま動いている版を控える
- `/srv/n8n` の空きが、`/srv/n8n/data` の大きさより多い。`df -h /srv/n8n` と `sudo du -sh /srv/n8n/data` で見る
- 前のコピー `/srv/n8n/data-backup` が残っていない。残っていると、n8n を止める前に `mkdir` が失敗する

サーバーで `n8n/` に移り、次のコマンドを実行する。途中で失敗すると、残りは実行しない。 Renovate の起動と重なる時刻は避ける。

```bash
git pull \
  && sudo docker compose pull n8n \
  && sudo mkdir /srv/n8n/data-backup \
  && sudo docker compose stop n8n \
  && sudo cp -aT /srv/n8n/data /srv/n8n/data-backup \
  && sudo docker compose up -d
```

`mkdir` よりあとで失敗したら、原因を直し、途中までのコピー `/srv/n8n/data-backup` を消してからやり直す。

SQLite のファイルは、書き込み中にコピーすると壊れることがあるため、n8n を止めてからコピーする。

反映したら、画面にログインでき、Webhook と定期実行のワークフローが動くことを確認する。
問題がなければ、`/srv/n8n/data-backup` を消す。暗号化キーと認証情報が入っているため、残さない。

## n8n を元の版に戻す

版を戻すだけでは、データベースの形は元に戻らない。 n8n を止め、更新する前にコピーしたデータと入れ替えてから、元の版で起動する。更新した後の変更は失われる。

サーバーで `n8n/` に移り、次のコマンドを実行する。途中で失敗すると、残りは実行しない。 `<コミット>` には、`git log --oneline -- compose.yml` で調べた、更新する前のコミットを入れる。

```bash
sudo docker compose stop n8n \
  && sudo mv -T /srv/n8n/data /srv/n8n/data-failed \
  && sudo cp -aT /srv/n8n/data-backup /srv/n8n/data \
  && git checkout <コミット> -- compose.yml \
  && sudo docker compose up -d
```

コピーを今のデータに重ねると、新しい版で増えたファイルが混ざるため、入れ替えにする。

サーバーの `compose.yml` だけを戻した状態なので、main の版も PR で戻す。
マージしたら、サーバーで `git restore --staged --worktree compose.yml` を実行し、`git pull` する。
元の版で動くことを確認したら、`/srv/n8n/data-backup` と `/srv/n8n/data-failed` を消す。

## OS を更新する

OS のセキュリティ更新は、Ubuntu の unattended-upgrades が毎日自動で入れる。
再起動が要る更新を入れたときは、日本時間の 4:30 に自動で再起動し、そのあいだ n8n も止まる。
ワークフローの定期実行は、この時刻と重ねない。
設定は [`cloud-init.yaml`](../infra/n8n/cloud-init.yaml) にあり、インスタンスを作ったときに入る。

セキュリティ以外の更新と、Docker のリポジトリから入れたパッケージは、自動では入らない。
サーバーで `sudo apt upgrade` を実行する。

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

ワークフローを取り込む前に、開いているバックアップの PR をマージする。
マージしていない変更は main にないため、古いワークフローで上書きしてしまう。
取り込むときは、`import-workflows.sh` が `git pull` で main の最新にする。PR が残っていれば、何も取り込まずに止まる。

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
通すワークフローの名前は、[`cloudflare.tf`](../infra/n8n/cloudflare.tf) の `public_webhook_workflows` に書く。

- 通すのは、書いたワークフローにある Slack トリガーのパスだけ。パスは、[`n8n/workflows/`](../n8n/workflows/) の JSON にある `webhookId` から作る
- ワークフローを作り直すと `webhookId` が変わる。バックアップの PR をマージしてから、`infra/n8n` で `terraform apply` を実行する。実行するまで、Slack からの Webhook は届かない
- n8n にある Slack の認証情報に、Slack アプリの Signing Secret を入れる。入っていないと、Slack からの Webhook を受け取れない
