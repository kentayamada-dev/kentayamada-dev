# 開発のドキュメント

## 概要

このリポジトリでは、[`portfolio/`](../portfolio/) にある Astro のサイトを開発している。
サイトには日本語（`/ja/`）と英語（`/en/`）のページがあり、`/` を開くとブラウザの言語で振り分ける。
言語を切り替えたあとは、ブラウザの言語より選んだ言語を優先する。 `/` だけをリクエストごとに描くため、Cloudflare Workers のアダプターを使う。
サイトは Cloudflare Workers で公開し、main に変更が入るとデプロイする。
ラベルを付けた PR は、PR ごとのプレビューとしてデプロイする。 n8n を動かすインフラは、[`n8n/`](../n8n/) で Terraform を使って管理する。
開発は Dev Container のなかで進める。 Node.js・pnpm・Terraform はコンテナで使うため、ホストには要らない。 pnpm の版は [portfolio の Dockerfile](../.devcontainer/portfolio/Dockerfile) と [`portfolio/package.json`](../portfolio/package.json) の両方に書き、Renovate が同じ PR で両方を更新する。 Terraform の版は [portfolio の Dockerfile](../.devcontainer/portfolio/Dockerfile) と [infra の Dockerfile](../.devcontainer/infra/Dockerfile) に書き、Renovate が同じ PR で両方を更新する。

## 開発環境の始め方

開発環境は macOS だけをサポートしている。
ほかの OS では、コンテナを開く前に止まる。

ホストに次のものを入れておく。

- [Docker Desktop](https://www.docker.com/products/docker-desktop) など、Docker Compose を使える Docker
- [Visual Studio Code](https://code.visualstudio.com/) と [Dev Containers 拡張機能](https://marketplace.visualstudio.com/items?itemName=ms-vscode-remote.remote-containers)
- ターミナルから VS Code を開く `code` コマンド（入れ方は [VS Code のドキュメント](https://code.visualstudio.com/docs/setup/mac) にある）
- [jq](https://formulae.brew.sh/formula/jq)

## ドキュメントの一覧

- [CI](ci.md): 検査の一覧、PR での検査・定期検査・依存の更新が動くしくみと、ワークフローを足すときの決まり
- [n8n](n8n.md): n8n を動かす OCI と Cloudflare の構成、Terraform を実行する方法、サーバーの準備と運用
- [portfolio](portfolio.md): Cloudflare Workers で Worker とドメインを作る方法、デプロイするワークフロー、PR ごとのプレビュー
- [infra](infra.md): n8n・portfolio の Terraform を実行する Dev Container、OCI の認証情報・Cloudflare のトークンの用意、state のバケット
- [GitHub リポジトリの準備](github-setup.md): 新しく作ったリポジトリで、管理者がする作業と、GitHub での設定の理由
- [Claude Code での開発](claude-code.md): 手動で起動するスキル、サンドボックスの決まり、デスクトップアプリでのプレビュー
