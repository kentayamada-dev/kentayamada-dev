# 開発のドキュメント

## 概要

このリポジトリでは、私のポートフォリオページ（[`portfolio/`](../portfolio/)）、プロフィールに載せる天気の画像（[`weather/`](../weather/)）、n8n による自動化（[`n8n/`](../n8n/)）を管理している。

## 開発環境の始め方

ホストに次のものを入れておく。 Node.js・pnpm・Terraform は Dev Container で使うため、ホストには要らない。

- [Docker Desktop](https://www.docker.com/products/docker-desktop) など、Docker Compose を使える Docker
- [Visual Studio Code](https://code.visualstudio.com/) と [Dev Containers 拡張機能](https://marketplace.visualstudio.com/items?itemName=ms-vscode-remote.remote-containers)
- ターミナルから VS Code を開く `code` コマンド（入れ方は [VS Code のドキュメント](https://code.visualstudio.com/docs/setup/mac) にある）
- [jq](https://formulae.brew.sh/formula/jq)
- [bash](https://formulae.brew.sh/formula/bash) 5.3 以上。macOS 標準の bash は 3.2 のため、新しい bash を入れ、PATH で `/bin` より前に置く

Dev Container の開き方は [`Makefile`](../Makefile) にある。

## ドキュメントの一覧

- [CI](ci.md): 検査の一覧、PR での検査・定期検査・依存の更新が動くしくみと、ワークフローを足すときの決まり
- [n8n](n8n.md): n8n を動かす OCI と Cloudflare の構成、Terraform を実行する方法、サーバーの準備と運用
- [portfolio](portfolio.md): 言語の振り分け、Cloudflare Workers で Worker とドメインを作る方法、デプロイと PR ごとのプレビュー、ページを検査するしくみ
- [weather](weather.md): プロフィールの画像に描くもの、天気予報を取得するしくみと出典の書き方、Worker とドメインを作る方法、デプロイと PR ごとのプレビュー
- [zone](zone.md): ゾーン全体に効く HTTPS の設定と `security.txt` を、Terraform で管理する方法
- [infra](infra.md): Terraform とそれを実行する Dev Container、認証情報の渡し方、トークンを作る手順と権限、state を置くバケット
- [GitHub リポジトリの準備](github-setup.md): 新しく作ったリポジトリで、管理者がする作業と、GitHub での設定の理由
- [Claude Code での開発](claude-code.md): 手動で起動するスキル、サンドボックスの決まり、デスクトップアプリでのプレビュー
