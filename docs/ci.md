# CI

CI は GitHub Actions で動かし、PR での検査・定期検査・依存関係の更新・Worker へのデプロイと PR ごとのプレビューをする。
デプロイとプレビューは [portfolio](portfolio.md) と [weather](weather.md) にある。
ワークフローは [`.github/workflows/`](../.github/workflows/) にあり、検査の内容はそれぞれの `name` に書いている。

## 検査の一覧

| 検査 | ツール | PR | 定期 |
| --- | --- | --- | --- |
| [文章の表記](../.github/workflows/node-lint.yml) | textlint | ✓ | - |
| [英単語の綴り](../.github/workflows/lint.yml) | typos | ✓ | - |
| [英語の文法と言い回し](../.github/workflows/lint.yml) | Vale | ✓ | - |
| [Markdown の書式](../.github/workflows/lint.yml) | markdownlint-cli2 | ✓ | - |
| [フォーマット](../.github/workflows/node-lint.yml) | oxfmt | ✓ | - |
| [文字コード・改行・インデント](../.github/workflows/lint.yml) | editorconfig-checker | ✓ | - |
| [YAML の構文と書式](../.github/workflows/lint.yml) | yamllint | ✓ | - |
| [設定ファイルのスキーマ](../.github/workflows/lint.yml) | check-jsonschema | ✓ | - |
| [リンク切れ（リポジトリのなか）](../.github/workflows/lint.yml) | lychee | ✓ | - |
| [リンク切れ（外部）](../.github/workflows/lychee.yml) | lychee | - | 毎週 |
| [コードの重複](../.github/workflows/node-lint.yml) | jscpd | ✓ | - |
| [portfolio の型・静的解析・ビルド・ページの検査](../.github/workflows/portfolio-check.yml) | pnpm・oxfmt・oxlint・ESLint・[自作のスクリプト](../portfolio/scripts/check-templates.mts)・Vitest・Astro・Knip・Playwright・Nu Html Checker・`cf`・Lighthouse CI | ✓ | - |
| [weather の型・静的解析・テスト・ビルドの検査](../.github/workflows/weather-check.yml) | pnpm・oxfmt・oxlint・Knip・Vitest・wrangler・Playwright | ✓ | - |
| [Terraform の書式・構文](../.github/workflows/infra-check.yml) | Terraform | ✓ | - |
| [シェルスクリプトの静的解析・テスト](../.github/workflows/lint.yml) | ShellCheck・shfmt・Bats | ✓ | - |
| [複数の場所に書く値の一致](../.github/workflows/lint.yml) | [自作のスクリプト](../.github/scripts/check-shared-values/check-shared-values.sh) | ✓ | - |
| [Dockerfile の書き方](../.github/workflows/lint.yml) | hadolint | ✓ | - |
| [ワークフローの構文](../.github/workflows/lint.yml) | actionlint | ✓ | - |
| [ワークフローの規約](../.github/workflows/lint.yml) | ghalint | ✓ | - |
| [ワークフローのセキュリティ](../.github/workflows/lint.yml) | zizmor | ✓ | - |
| [ワークフローの依存の固定](../.github/workflows/lint.yml) | gh-actions-lock | ✓ | - |
| [Renovate の設定](../.github/workflows/renovate-config-validator.yml) | renovate-config-validator | ✓ | - |
| [シークレットの混入](../.github/workflows/lint.yml) | betterleaks | ✓ | - |
| [依存関係の脆弱性](../.github/workflows/osv-scanner.yml) | OSV-Scanner | ✓ | 毎日 |
| [依存関係のライセンス](../.github/workflows/osv-scanner.yml) | OSV-Scanner | ✓ | - |
| コードスキャン | CodeQL | ✓ | 毎週 |
| [PR タイトルの形式](../.github/workflows/pr-title.yml) | action-semantic-pull-request | ✓ | - |
| [コミットの署名](../.github/workflows/signed-commits.yml) | [自作のスクリプト](../.github/scripts/check-signed-commits/check-signed-commits.sh) | ✓ | - |
| [GitHub の設定と定義のずれ](../.github/workflows/settings-drift.yml) | [自作のスクリプト](../.github/scripts/sync-github-settings/sync-github-settings.sh) | - | 毎日 |
| [security.txt の期限](../.github/workflows/security-txt.yml) | [自作のスクリプト](../.github/scripts/check-security-txt/check-security-txt.sh) | - | 毎週 |

コードスキャンは、ワークフローではなく GitHub の設定で動かしている。
設定の定義は [`.github/settings/security.json`](../.github/settings/security.json) にある。

## PR の検査

PR を作るか、PR に push すると、検査のワークフローが動く。

- PR で動く検査は、どれも main のルールセットで必須チェックにしている。1 つでも失敗すると、マージできない
- 必須チェックは、PR のブランチが main の最新を含むことも求める。main に遅れた PR は、main を取り込んでから検査し直す
- portfolio・weather・infra の検査は、検査が読むファイルを変えた PR だけで動く。ほかの PR では飛ばされ、必須チェックは通る。main への push では、いつも動く
- GitHub のコードスキャン（CodeQL）も、PR ごとに動く。アラートが出ると、重大度によらず、ルールセットがマージを止める
- 外部のコントリビューターによる PR では、管理者が承認するまでワークフローは動かない

検査に使うツールは、[`.github`](../.github) で版を固定し、CI で入れる。 portfolio・weather・infra の検査だけは、それぞれの Dev Container と同じイメージのなかで実行する。 portfolio と weather は、それぞれにある `package.json` のスクリプトを、infra は [`infra/`](../infra/) にある Terraform のコマンドを実行する。
実行するものは、それぞれのワークフローにある（[portfolio](../.github/workflows/portfolio-check.yml)・[weather](../.github/workflows/weather-check.yml)・[infra](../.github/workflows/infra-check.yml)）。 Dev Container のなかで同じものを実行すれば、push する前に結果を確認できる。 何を検査するかと、手元で検査する方法は、[portfolio](portfolio.md) と [weather](weather.md) にある。

### 依存関係の脆弱性とライセンス

PR では、OSV-Scanner で依存関係の脆弱性とライセンスを検査する。

- PR で新しく入る脆弱性と、非推奨（deprecated）になった版の依存があると失敗する。main にすでにあるものでは失敗しない
- これまでにない種類のライセンスが依存関係に入ると失敗する。許可するライセンスの一覧は [ワークフロー](../.github/workflows/osv-scanner.yml) にある
- OSV-Scanner がライセンスを判定できないパッケージは、[`.github/osv-scanner-licenses.toml`](../.github/osv-scanner-licenses.toml) でライセンスを指定する
- 脆弱性や非推奨の依存をすぐに直せないときは、ロックファイルと同じディレクトリの `osv-scanner.toml` で、理由と期限を付けて除外する
- 非推奨で除外した依存は、PR では脆弱性も検査しない。あとから公開された脆弱性は、main の定期検査で見つける

### 英語の文法と言い回し

PR では、Vale で英語の文章を検査する。
検査するのは、[`README.md`](../README.md) と英語の記事に加えて、portfolio で `.astro` に書いた英文。
設定は [`.github/vale/vale.ini`](../.github/vale/vale.ini) にあり、使わないルールの理由は、そのコメントに書いている。

- ルールは 2 つのパッケージから入れる。文法の誤りは Harper が見つける。受け身や回りくどい言い回しは、Microsoft の基準が見つける
- 綴りは、Vale に入っている辞書で検査する。続けて 2 回書いた語や、登録した語と大文字・小文字が違う書き方も見つける
- `.astro` からは、[`Wordings.yml`](../.github/vale/styles/config/views/Wordings.yml) で決めた形の行だけを取り出して検査する。1 行に 2 つ以上の文字列を書くと、検査されない。文に埋め込んだ変数のうち、名前に `.` を含むもの（`${person.en.school}` など）は読み飛ばす
- 提案だけの軽い指摘でも失敗する
- 固有名詞や、指摘された語をそのまま使いたいときは、[`accept.txt`](../.github/vale/styles/config/vocabularies/Site/accept.txt) に足す

### コードの重複

PR では、jscpd でコードの重複を検査する。
設定は [`.github/jscpd/.jscpd.json`](../.github/jscpd/.jscpd.json) にある。 JSON にはコメントを書けないため、設定の理由をここに書く。

- 重複が見つかると失敗する。jscpd は、終了コードを指定しないと、重複があっても 0 で終わる（[Exit codes](https://github.com/kucherenko/jscpd/blob/v5.4.3/docs/rust.md#exit-codes)）
- 検査するファイルが 1 つもないときにも失敗する。除外を誤ってすべてのファイルを除いても、0 で終わらないようにする
- 次のファイルは検査しない
  - `pnpm-lock.yaml`・`.terraform.lock.hcl`: pnpm や Terraform が生成し、重複を手で直せない
  - `node_modules`: `.gitignore` に一致せず、CI で入れたパッケージまで検査される
  - ワークフロー: `on`・`permissions`・`concurrency` やセットアップのステップを、ファイルごとに書くしかない
  - `pnpm-workspace.yaml`: 意図して同じ設定にそろえている
  - [`n8n/workflows/`](../n8n/workflows/): n8n のワークフローを書き出したバックアップの JSON。手で直しても次のバックアップで戻る
- 検査は 3 回に分ける。アプリごとに、アプリのディレクトリ・Dev Container・Terraform をまとめて検査する。アプリ以外のファイルは、アプリを除いて 1 回で検査する
  - アプリどうしの重複は報告しない。アプリとほかのファイルにまたがる重複も報告しない
  - weather の設定ファイル・Dev Container・Terraform は portfolio から写したもので、どちらかをなくしても、もう一方が動くよう、別々に持っている。理由は [weather](weather.md) にある

## 定期検査

PR の検査では見つからない問題を、main で定期的に検査する。
どの検査も、Actions の画面か `gh workflow run` から手動で実行できる。

- [リンク切れ](../.github/workflows/lychee.yml): 外部のリンクを検査する。応答が `429`・`502`・`503`・`504` のリンクは、切れていないものとして扱う。PR の検査は、ネットワークを使わずに、リポジトリ内のリンクだけを検査する
- [依存関係の脆弱性とライセンス](../.github/workflows/osv-scanner.yml): main の依存関係に、あとから公開された脆弱性と、あとから非推奨になった版を見つける。main への push でも動き、見つけた脆弱性は Code scanning のアラートにも出る。非推奨の版と、非推奨で除外した依存の脆弱性はアラートに出ないため、issue の本文から実行のログを確認する
- [GitHub の設定と定義のずれ](../.github/workflows/settings-drift.yml): GitHub 上で変えた設定や、定義の反映し忘れを見つける。定義は [`.github/settings/`](../.github/settings/) にある
- [security.txt の期限](../.github/workflows/security-txt.yml): 本番で配信している `security.txt` の `Expires` を読む。期限まで 30 日を切ったときと、`security.txt` を取得できないか読めないときに失敗する。延ばし方は [zone](zone.md) にある

GitHub の設定と定義のずれを見つける検査は、管理者が登録したトークンで GitHub の設定を読む。
登録の手順は [GitHub リポジトリの準備](github-setup.md) にある。
トークンの期限切れなどで設定を読めないときも検査は失敗し、issue の本文にエラーが載る。

### 結果の知らせ方

定期検査は、結果を issue で知らせる。
定期実行が失敗しても、GitHub が通知するのは cron の行を最後に変えた人だけになる。
根拠は [GitHub のドキュメント](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows) にある。

- 検査が失敗すると、issue を作る。同じ検査の issue が開いていれば、新しく作らずに本文を最新の結果に書き換える
- 検査が通ると、同じ検査の開いている issue を閉じる。直したら、次の検査を待つか手動で実行すると、issue が閉じる
- 同じ検査の issue かどうかは、タイトルで判定する。タイトルを変えると、次の失敗で別の issue ができる
- 依存関係の検査についての issue を書き換えるのは、main で動いた検査だけ。ほかのブランチを指定して手動で実行しても、issue は変わらない

## 依存関係の更新

依存関係は、Renovate が PR を作って更新する。 Renovate は、n8n が 1 日に何度も起動する GitHub Actions のワークフローで動き、専用に作った GitHub App のトークンで操作する。
起動のしかたは [n8n](n8n.md) にある。 App の作り方は [GitHub リポジトリの準備](github-setup.md) にある。 App のトークンで作ったコミットには GitHub が署名するため、Renovate の PR も署名の検査を通る。

- 新しい版は、公開から決まった日数がたつまで PR にしない
- pnpm と uv のロックファイルは、間接の依存も公開から日数がたった版で更新する。この日数は、PR にするまでの日数より短い
- 脆弱性を直す更新は、PR にするまでの日数を待たない。ただし、pnpm と uv のロックファイルで使う日数は待つ
- 手で依存を足したときも、pnpm と uv はロックファイルで使う日数がたった版しか選ばない
- Terraform のプロバイダは版を固定し、ロックファイルの更新では上げない。新しい版は、ほかの依存と同じ日数を待ってから PR にする
- minor・patch などの小さな更新と、ロックファイルの更新は、必須チェックが通ると自動マージされる。どの更新を自動マージするかは [Renovate の設定](../.github/renovate.json5) にある
- major の更新は自動マージしない。リリースノートと影響を確認してから、手でマージする
- 脆弱性を直す PR も Renovate が作る。Dependabot の security updates（修正 PR を自動で作る機能）は無効にしている
- 更新の状況は、Renovate が開いておく issue（Dependency Dashboard）にまとまる

### 自動マージの進み方

main のルールセットは、PR のブランチが main の最新を含むまでマージさせない。
そのため、自動マージの PR が 1 件マージされると、残りの PR は main に遅れてマージされなくなる。
遅れた PR は Renovate が次の実行で main に追いつかせ、チェックが通るとマージされる。
自動マージは、これを繰り返して 1 件ずつ進む。

Renovate の PR に自分でコミットすると、Renovate はそのブランチを更新しなくなる。
根拠は [Renovate のドキュメント](https://docs.renovatebot.com/updating-rebasing/) にある。
その PR は、main への追いつかせも自分でする。

## ワークフローを足すとき

アクションの許可・必須チェック・environment は、[`.github/settings/`](../.github/settings/) の定義で管理している。
定義を変えても、管理者が GitHub に反映するまで効かない。
反映の手順は [GitHub リポジトリの準備](github-setup.md) にあり、反映し忘れは定期検査が知らせる。

検査を足すときや変えるときは、「検査の一覧」にある表も合わせる。

権限とトリガーがほかの検査と同じなら、新しいワークフローを作らずに、既存のジョブにステップを足す。
ツールを mise・アクション・gh で入れるなら [lint](../.github/workflows/lint.yml) に、pnpm で入れるなら [node-lint](../.github/workflows/node-lint.yml) に足す。
無料プランでは、同時に動かせるジョブが 20 までになる（[Actions limits](https://docs.github.com/en/actions/reference/limits#job-concurrency-limits-for-github-hosted-runners)）。 PR ごとのジョブが増えると、ほかの検査が終わるまで待つことになるため。

### 書き方

ほかのワークフローと同じ書き方にそろえる。
次の点は、どのワークフローでもそろえている。理由はワークフローのコメントにある。

- 権限は要るものだけを与え、書き込みの権限はジョブごとに与える
- ランナーで動くジョブには、`timeout-minutes` を付ける
- `actions/checkout` には、`persist-credentials: false` を付ける
- PR で動くワークフローは、同じ PR に push し直したら、古い実行を取り消す

ワークフローとアクションの定義は、actionlint・ghalint・zizmor が PR で検査する。 zizmor は、environment のないジョブで `GITHUB_TOKEN` 以外のシークレットを使うと指摘する。

### シークレット

`GITHUB_TOKEN` 以外のシークレットは、environment のシークレットとして登録し、使うジョブに `environment` を付ける。
リポジトリのシークレットには置かない。
理由は [`github-setup.md`](github-setup.md) にある。

- environment を足すときは、[`.github/settings/environments.json`](../.github/settings/environments.json) に定義し、管理者が GitHub に反映する
- main でしか動かないジョブの environment は、デプロイできるブランチを main だけにする
- デプロイを記録しないジョブは、`environment` に `deployment: false` を付ける。付けないと、ジョブが動くたびにデプロイが作られる
- シークレットは、`gh secret set <名前> --env <environment>` で登録する。environment がないと登録できない

### 使えるアクション

リポジトリの設定で、使えるアクションを絞っている。

- 使えるのは、GitHub 製のもの・Marketplace で検証された作者が作ったもの・[`.github/settings/actions.json`](../.github/settings/actions.json) に足したものだけ
- アクションは、コミットの SHA かロックファイルで固定しないと使えない
- ワークフローのアクションは、`v1.2.3` など、完全な版のタグを指定し、ロックファイルで固定する。版とロックファイルは Renovate が更新する
- [composite アクションの定義](../.github/actions/) と再利用ワークフローの呼び出し（ジョブにある `uses:`）は、ロックファイルで固定できないため、コミットの SHA で指定する。SHA に続けて、その版をコメントで書く。SHA と版は Renovate が更新する

ほかのアクションを使うときは、`actions.json` の `patterns_allowed` に足す。

### ワークフローのロックファイル

ワークフローのアクションは、間接の依存も [`.github/workflows/actions.lock`](../.github/workflows/actions.lock) で固定している。
ロックファイルにないワークフローは、GitHub の設定（Require lockfile というポリシー）で実行が止まる。 `uses:` を足したときや変えたときは、次のコマンドでロックファイルを更新し、ワークフローと一緒にコミットする。

```bash
gh actions-lock --no-narrow
```

- コマンドは GitHub CLI の拡張機能 [gh-actions-lock](https://github.com/github/gh-actions-lock) で、入れ方はリンク先にある
- `--no-narrow` を付けないと、SHA で指定している composite アクションの定義まで、版のタグに書き換わる
- ロックファイルが古いと、PR で gh-actions-lock の検査が失敗する

### 使えるイベント

ワークフローを動かせるイベントは、GitHub の設定（Restrict events というポリシー）で絞っている。
使えるのは、[`.github/settings/actions-policies/restrict-events.json`](../.github/settings/actions-policies/restrict-events.json) の `allowed_events` にあるイベントだけ。
ほかのイベントを使うときは、GitHub の画面でポリシーに足し、定義も合わせる。

### 必須チェック

PR で動くジョブを足すときは、ほかのジョブと同じく必須チェックにも足す。

- 必須チェックの名前は、ジョブの `name` になる。ジョブには `name` を付け、その名前は [`.github/settings/rulesets/main.json`](../.github/settings/rulesets/main.json) の必須チェックに足す
- `integration_id` は、ほかの項目と同じ GitHub Actions の ID にする
- ジョブの名前を変えるときは、ルールセットの名前も合わせる

`if` で飛ばしたジョブは成功と報告され、必須チェックを通る。
根拠は [GitHub のドキュメント](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-jobs-with-conditions) にある。

1 つの検査をジョブに分けて並べて動かすときは、分けたジョブの結果をまとめるジョブも足し、そのジョブだけを必須チェックにする。
分け方を変えても、ルールセットを変えずに済むため。
まとめるジョブは、分けたジョブが失敗しても飛ばされないようにし、失敗として報告させる。
例は [portfolio のワークフロー](../.github/workflows/portfolio-check.yml) にある。

検査が読むファイルを変えた PR だけで動かすときは、`on.pull_request.paths` で絞らない。
ワークフローごと飛ばされると、必須チェックが待ちのまま残り、PR をマージできなくなる。
根拠は [GitHub のドキュメント](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks) にある。
代わりに、判定のジョブを足して、検査のジョブを `if` で飛ばす。

- 判定のジョブでは、[判定のスクリプト](../.github/scripts/detect-changes/detect-changes.sh) に、検査が読むファイルとディレクトリを渡す
- 必須チェックにするジョブは、判定で飛ばすと決めたときだけ、飛ばされた検査を通す。判定が失敗したか取り消されたときは、失敗として報告させる
- main への push では判定せず、いつも動かす。渡し忘れたファイルがあっても、マージしたあとの検査で見つけられる

検査が読むファイルを増やしたときは、判定に渡すパスにも足す。足さないと、そのファイルだけを変えた PR で検査が飛ばされる。
渡したパスがリポジトリからなくなると、判定が失敗する。移したか消したときは、渡すパスも合わせる。

### ツールの入れ方

ツールの版は [`.github`](../.github) で固定し、Renovate が更新する。

- CLI のツールは、[`.github/mise.toml`](../.github/mise.toml) に足し、[`.github/actions/setup-mise`](../.github/actions/setup-mise) のアクションで入れる。足すときの手順は、`mise.toml` のコメントにある
- npm パッケージのツールは、[`.github`](../.github) にツールごとのディレクトリを作り、pnpm で入れる。`pnpm-workspace.yaml` は、ほかのディレクトリと同じ設定にする
- Python パッケージのツールは、[`.github`](../.github) にツールごとのディレクトリを作り、uv で入れる

npm のパッケージは、pnpm 本体も含めて、[Takumi Guard](https://shisho.dev/docs/t/guard/) のレジストリから取得する。

### 定期検査を足すとき

- `schedule` と `workflow_dispatch` は、ワークフローが main にないと動かない。動作は、main にマージしてから確認する
- 結果を issue で知らせるときは、[報告のスクリプト](../.github/scripts/report-scheduled-check/report-scheduled-check.sh) に検査の種類を足す

根拠は、GitHub のドキュメントにある [schedule](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) と [workflow_dispatch](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflow_dispatch) の説明。
