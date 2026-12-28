# infra

## 概要

[`infra/`](../infra/) には、n8n・portfolio・weather・zone の Terraform を、それぞれのディレクトリに分けて置く。 zone には、ゾーン全体に効く設定を置く。 infra の Dev Container は、この Terraform を実行するためのコンテナ。 Terraform の認証情報は、このコンテナだけに渡す。 portfolio と weather の Dev Container には、認証情報を渡さない。 pnpm で入れた依存パッケージのコードが動くため。

## 認証情報

n8n が使う OCI の provider と backend は、`~/.oci/config` にある API キーで認証する。

- ホストの `~/.oci` を、infra の Dev Container に読み取り専用でマウントする
- `~/.oci/config` の `key_file` は、`~/.oci/` から始まる形で書く。ホストの絶対パスで書くと、コンテナのなかで鍵を読めない

portfolio・weather・zone の backend は、R2 の API トークンで認証する。

- トークンは、Cloudflare のドキュメントにある [手順](https://developers.cloudflare.com/r2/api/tokens/) で作る。権限は `Object Read & Write` にし、state を置くバケットだけに絞る
- 作ったときに表示される鍵を、ホストの `~/.aws/credentials` に書く。プロファイルの名前は、[`infra/r2.tfbackend`](../infra/r2.tfbackend) の `profile` にする。Access Key ID は `aws_access_key_id` に、Secret Access Key は `aws_secret_access_key` に書く。ファイルの形式は、AWS の [shared config and credentials files](https://docs.aws.amazon.com/sdkref/latest/guide/file-format.html) にある
- ホストの `~/.aws` を、infra の Dev Container に読み取り専用でマウントする

Cloudflare の provider は、環境変数 `CLOUDFLARE_API_TOKEN` のトークンを使う。

- トークンは、Cloudflare のダッシュボードで「My Profile」→「API Tokens」に進み、テンプレートは使わずに作る。手順は Cloudflare の [Create API token](https://developers.cloudflare.com/fundamentals/api/get-started/create-token/) にある
- ホストの `CLOUDFLARE_API_TOKEN` を、infra の Dev Container に渡す。渡っていなければ、コンテナの端末で `export` する

どの認証情報も、infra の Dev Container だけが読む [`.devcontainer/compose.credentials.yaml`](../.devcontainer/compose.credentials.yaml) で渡す。
そのため、portfolio と weather の Dev Container と、Dev Container の外で `docker compose run` を実行したコンテナには、渡らない。

`CLOUDFLARE_API_TOKEN` で渡すトークンは 1 つなので、次の権限をすべて付ける。
アカウントの権限とゾーンの権限は、別々のポリシーに入れる。

| 範囲 | 権限 | アクセス | 使う Terraform |
| --- | --- | --- | --- |
| アカウント | `Cloudflare One Connector: cloudflared` | `Edit` | n8n |
| アカウント | `Access: Apps and Policies` | `Edit` | n8n |
| アカウント | `Workers Scripts` | `Edit` | portfolio・weather |
| n8n・portfolio のゾーン | `DNS` | `Edit` | n8n・portfolio |
| portfolio のゾーン | `Single Redirect` | `Edit` | portfolio |
| zone で管理するゾーン | `Zone Settings` | `Edit` | zone |

## state のバケット

Terraform の state は、管理するリソースと同じサービスに置く。 OCI と Cloudflare のリソースを管理する n8n の state は、OCI Object Storage のバケット `terraform-state` に置く。 Cloudflare のリソースだけを管理する portfolio・weather・zone の state は、R2 のバケットに、別々の key で置く。 key は、ディレクトリの名前で始める。 バケット名は、[`infra/r2.tfbackend`](../infra/r2.tfbackend) の `bucket` にある。

どちらのバケットも Terraform で管理しないため、先に作る。

- OCI のバケットは、バージョニングを有効にした非公開のバケットにする
- R2 は、ダッシュボードで購入の手続きをしてから使える。バケットは、公開のアクセスを有効にしない
- R2 はバージョニングに対応していないため、R2 に置いた state は古い版に戻せない

## Terraform を実行する

Terraform は、infra の Dev Container 内で、[`infra/`](../infra/) にある、それぞれのディレクトリに移ってから実行する。 Dev Container の開き方は [`Makefile`](../Makefile) にある。 backend と変数を用意する手順は、それぞれ [n8n](n8n.md)・[portfolio](portfolio.md)・[weather](weather.md)・[zone](zone.md) にある。

`terraform init` は、`.terraform.lock.hcl` にないプラットフォームのハッシュを足す。 infra の Dev Container で初めて実行して差分が出たら、コミットする。

## Terraform の版

Terraform の版は、次の場所で同じにする。 どの場所の更新も、[Renovate の設定](../.github/renovate.json5) で同じ PR にまとめている。

- [infra の Dockerfile](../.devcontainer/infra/Dockerfile) にある、Terraform のイメージ
- [`infra/`](../infra/) のディレクトリごとにある `versions.tf` の `required_version`
