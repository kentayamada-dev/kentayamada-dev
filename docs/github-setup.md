# GitHub リポジトリの準備

新しく作ったリポジトリ（フォークを含む）では、管理者が次の作業をする。
どの作業も、クローンしたリポジトリで実行する。
対象のリポジトリは、gh が git の remote から決める。

## 前提

[GitHub CLI](https://cli.github.com/) に、リポジトリ管理者のアカウントでログインしておく。
スクリプトは bash 5.3 以上で動かす。macOS 標準の bash は 3.2 のため、Homebrew などで新しい bash を入れ、PATH で `/bin` より前に置く。

## GitHub の設定を定義に合わせる

ルールセットやラベルなどの GitHub の設定は、[`.github/settings/`](../.github/settings/) の定義で管理している。
次の [スクリプト](../.github/scripts/sync-github-settings/sync-github-settings.sh) で、定義を GitHub に反映する。

```bash
.github/scripts/sync-github-settings/sync-github-settings.sh
```

- 反映するのは、ルールセット・リポジトリ設定・セキュリティ機能・Actions の権限・ラベル・environment とデプロイできるブランチ
- 定義にないルールセットとラベルは、GitHub から削除する
- Actions のポリシーは、API で反映できないものがあるため、どれも定義と比べるだけにする。違う箇所があると失敗するので、GitHub の画面で定義に合わせる
- 定義にない environment は、削除せずに、定義と違う箇所として示して失敗する。要るなら定義に足し、要らないなら GitHub の画面で削除する
- `--check` を付けると、GitHub を変えずに、定義と違う箇所だけを表示する
- 定義を変えたら、もう一度実行して反映する

ワークフローが使うシークレットは、リポジトリのシークレットではなく、environment のシークレットに登録する。
リポジトリのシークレットは、どのジョブからも使える。 environment のシークレットは、その environment を付けたジョブが、デプロイできるブランチの制限などの保護ルールを通ったときだけ使える。
リポジトリのシークレットに残すと、environment を付けていないジョブからも使えるため、environment に移したら消す。
根拠は [zizmor のドキュメント](https://github.com/zizmorcore/zizmor/blob/v1.32.0/docs/audits.md?plain=1#L1624-L1631) にある。

無料プランで environment を使えるのは、公開リポジトリだけになる。
非公開に変えた場合、environment の保護ルールとシークレットは無視される。
その結果、ワークフローは environment のシークレットを受け取れなくなる。
非公開にするなら、プランかシークレットの置き場所を見直す。
根拠は [Managing environments for deployment](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments#prerequisites) にある。

environment は、このスクリプトで作る。
定義は [`.github/settings/environments.json`](../.github/settings/environments.json) にある。 environment がないとシークレットを登録できないため、ほかの作業より先に実行する。

### 設定の理由

定義の JSON にはコメントを書けないため、値の理由はここに書く。
値を変えるときは、ここの理由も合わせて直す。

- `allowed_merge_methods` など: マージを squash だけにし、コミットのタイトルを PR のタイトル、本文を空にする。main の 1 コミットを 1 つの PR にし、形式を検査した PR のタイトルをコミットメッセージにするため。PR に含まれる途中のコミットとメッセージは、main に残さない
- `required_review_thread_resolution`: レビューのスレッドをすべて解決するまで、マージさせない。承認は求めていないので、レビューの指摘への対応漏れをこの条件で防ぐ
- `code_scanning` の `alerts_threshold`・`security_alerts_threshold`: CodeQL がアラートを出すと、重大度によらずマージを止める。重大度の低いアラートも見過ごさず、直すか誤検知として閉じるかをマージの前に決めるため
- `web_commit_signoff_required`: GitHub の画面で作るコミットに、sign-off を求める。画面から作るコミットにも、作成者が変更を出すことに同意した記録を残すため
- `can_approve_pull_request_reviews`: ワークフローのトークンに、PR の作成と承認を許可しない。人が見ないままマージできる経路を作らないため。Renovate は App のトークンで PR を作るので、許可しなくても困らない
- `immutable_releases`: 公開したリリースのタグとアセットを、あとから変えられないようにする。有効にする前のリリースには効かないため、リリースを作る前から有効にしておく
- `require-lockfile` の `exclude`: ロックファイルを求める対象から、OSV-Scanner のワークフローを外す。呼び出している再利用ワークフローの側にロックファイルがなく、対象にすると実行が止まるため。根拠は [GitHub のドキュメント](https://docs.github.com/en/actions/how-tos/administer/enforce-workflow-lockfiles) にある
- `restrict-events` の `allowed_events`: ワークフローを動かせるイベントは、使っているものだけに絞る。ベースブランチの権限やシークレットで動く `pull_request_target` などが、誤って足されても動かないようにするため
- `portfolio-production`・`renovate`・`settings-drift`・`weather-production` の `branch_policies`: デプロイできるブランチを main だけにする。これらを使うジョブは main でしか動かさないため、ほかのブランチで動いたワークフローからは、シークレットを使えないようにする
- `portfolio-preview`・`weather-preview` の `deployment_branch_policy`: ブランチを限らない。プレビューのジョブは、PR のブランチで動くため

## Renovate の GitHub App を作る

Renovate は、このリポジトリ用に作った GitHub App のトークンで依存を更新する。
次の [スクリプト](../.github/scripts/create-renovate-app/create-renovate-app.sh) を実行し、表示に従って操作する。

```bash
.github/scripts/create-renovate-app/create-renovate-app.sh
```

1. ブラウザで App の作成画面が開くので、「Create GitHub App」を押す
2. 移った先で、ページの URL をアドレスバーからコピーし、ターミナルに貼り付ける。スクリプトが、App の秘密鍵を environment `renovate` のシークレットに登録する。クライアント ID は、リポジトリの変数に登録する
3. App のインストール画面が開くので、「Only select repositories」でこのリポジトリを選んでインストールする

environment `renovate` がなければ、App を作らずに失敗する。
先に「GitHub の設定を定義に合わせる」の手順で、environment を作っておく。

App の名前は GitHub 全体で一意にする必要がある。
ほかのアカウントで作るときは、[`.github/settings/renovate-app.json`](../.github/settings/renovate-app.json) の `name` を変えてから実行する。

### 作成済みの App を使うとき

App がすでにあるときは、[スクリプト](../.github/scripts/create-renovate-app/create-renovate-app.sh) に `--existing` を付けて実行する。 App を作らずに、すでにある App の秘密鍵を environment `renovate` のシークレットに登録する。
クライアント ID は、リポジトリの変数に登録する。

```bash
.github/scripts/create-renovate-app/create-renovate-app.sh --existing
```

1. ブラウザで GitHub App の一覧が開くので、使う App の「Edit」を押す
2. 「Credentials」の「Key pairs」で「New key」を押して、秘密鍵をダウンロードする
3. クライアント ID をコピーし、ターミナルに貼り付ける
4. ダウンロードした秘密鍵のファイルパスを、ターミナルに入力する。スクリプトが、秘密鍵とクライアント ID を登録する
5. 登録が済んだら、ダウンロードした秘密鍵のファイルを削除する
6. App のインストール先にこのリポジトリが含まれていなければ、追加する

[秘密鍵](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/managing-private-keys-for-github-apps) は 1 つの App に複数作れ、削除するまで使える。
ほかのリポジトリで使っている秘密鍵は、App の設定画面で削除しない。

## 定期検査に使うトークンを登録する

ワークフローが毎日、GitHub の設定と定義を比べる。
違う箇所があれば、issue を作って知らせる。
検査では、このリポジトリだけを対象にした fine-grained PAT で、GitHub の設定を読む。
次の [スクリプト](../.github/scripts/create-settings-read-token/create-settings-read-token.sh) を実行し、表示に従って操作する。

```bash
.github/scripts/create-settings-read-token/create-settings-read-token.sh
```

1. ブラウザで PAT の作成画面が、名前・期限・権限を入れた状態で開く
2. 「Repository access」の「Only select repositories」でこのリポジトリだけを選び、「Generate token」を押す。はじめは「All repositories」が選ばれていることがあり、そのまま作ると、すべてのリポジトリで設定を変えられるトークンになる
3. 表示されたトークンをコピーし、ターミナルに貼り付ける。スクリプトが、このリポジトリの設定を読めるかを確認し、読めたときだけ environment `settings-drift` のシークレット `SETTINGS_READ_TOKEN` に登録する

PAT は無期限で作る。
要る権限と、その理由は、スクリプトのコメントにある。 environment `settings-drift` がなければ、PAT の作成画面を開かずに失敗する。
先に「GitHub の設定を定義に合わせる」の手順で、environment を作っておく。
