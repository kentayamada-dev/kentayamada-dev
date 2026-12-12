# infra

## 概要

[`infra/`](../infra/) には、n8n と portfolio の Terraform を、[`infra/n8n/`](../infra/n8n/) と [`infra/portfolio/`](../infra/portfolio/) に分けて置く。 infra の Dev Container は、この Terraform を実行するためのコンテナ。 Terraform の認証情報は、このコンテナだけに渡す。 portfolio の Dev Container には、認証情報を渡さない。 pnpm で入れた依存パッケージのコードが動くため。

## 認証情報

OCI の provider と backend は、`~/.oci/config` の API キーで認証する。 portfolio が OCI を使うのは、backend だけ。

- ホストの `~/.oci` を、infra の Dev Container に読み取り専用でマウントする
- `~/.oci/config` の `key_file` は、`~/.oci/` から始まる形で書く。ホストの絶対パスで書くと、コンテナのなかで鍵を読めない

Cloudflare の provider は、環境変数 `CLOUDFLARE_API_TOKEN` のトークンを使う。

- トークンは、Cloudflare のダッシュボードで「My Profile」→「API Tokens」に進み、テンプレートは使わずに作る。手順は Cloudflare の [Create API token](https://developers.cloudflare.com/fundamentals/api/get-started/create-token/) にある
- ホストの `CLOUDFLARE_API_TOKEN` を、infra の Dev Container に渡す。渡っていなければ、コンテナの端末で `export` する

どちらの認証情報も、infra の Dev Container だけが読む [`.devcontainer/compose.credentials.yaml`](../.devcontainer/compose.credentials.yaml) で渡す。
そのため、portfolio の Dev Container と、Dev Container の外で `docker compose run` を実行したコンテナには、渡らない。

infra の Dev Container に渡すトークンは 1 つなので、次の権限をすべて付ける。
アカウントの権限とゾーンの権限は、別々のポリシーに入れる。

| 範囲                    | 権限                                    | アクセス | 使う Terraform |
| ----------------------- | --------------------------------------- | -------- | -------------- |
| アカウント              | `Cloudflare One Connector: cloudflared` | `Edit`   | n8n            |
| アカウント              | `Access: Apps and Policies`             | `Edit`   | n8n            |
| アカウント              | `Workers Scripts`                       | `Edit`   | portfolio      |
| n8n・portfolio のゾーン | `DNS`                                   | `Edit`   | n8n・portfolio |
| portfolio のゾーン      | `Single Redirect`                       | `Edit`   | portfolio      |
| portfolio のゾーン      | `Zone Settings`                         | `Edit`   | portfolio      |

## state のバケット

n8n と portfolio の state は、OCI Object Storage のバケット `terraform-state` に、別々の key で置く。
バケットは Terraform で管理しないため、バージョニングを有効にした非公開のバケットを、先に作る。

## Terraform を実行する

Terraform は、infra の Dev Container 内で、[`infra/n8n/`](../infra/n8n/) か [`infra/portfolio/`](../infra/portfolio/) に移ってから実行する。 Dev Container の開き方は [`Makefile`](../Makefile) にある。 backend と変数を用意する手順は、それぞれ [n8n](n8n.md)・[portfolio](portfolio.md) にある。

`terraform init` は、`.terraform.lock.hcl` にないプラットフォームのハッシュを足す。 infra の Dev Container で初めて実行して差分が出たら、コミットする。

## Terraform の版

Terraform の版は、次の 3 か所で同じにする。 3 か所の更新は、[Renovate の設定](../.github/renovate.json5) で同じ PR にまとめている。

- [infra の Dockerfile](../.devcontainer/infra/Dockerfile) にある、Terraform のイメージ
- [`infra/n8n/versions.tf`](../infra/n8n/versions.tf) と [`infra/portfolio/versions.tf`](../infra/portfolio/versions.tf) にある `required_version`
