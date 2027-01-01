# portfolio

## 概要

[`portfolio/`](../portfolio/) のサイトは、Astro で作り、公開には Cloudflare Workers を使う。
サイトには日本語（`/ja/`）と英語（`/en/`）のページがあり、`/` を開くとブラウザの言語で振り分ける。
どちらの言語にも、トップページ・ブログ・プロジェクトのページがある。ブログとプロジェクトは、資格のバッジより下に置いたリンクから開ける。
ブログへのリンクの下には、記事へのリンクを新しい順に並べ、右端の矢印で開け閉めできる。ブログの一覧と記事では開いておき、ほかのページでは閉じておく。
記事のタイトルが 1 行に収まらないときは、末尾を省く。
ブログには、記事の公開日・タイトル・説明を、新しい順にカードで並べる。カードのどこを押しても、記事を開ける。
プロジェクトのページには、GitHub のプロフィールでピンしたリポジトリを、GitHub のカードに似せた見た目で並べる。カードのどこを押しても、GitHub のリポジトリを開ける。
名前の下には、持っている資格のバッジを並べ、それぞれから Credly にある証明のページを開ける。
広い画面ではサイドバーの、狭い画面ではドロワーの下端に、RSS フィードと GitHub のプロフィールへのリンクを、アイコンだけのボタンで並べる。
狭い画面では、ページをスクロールしても、ヘッダーが画面の上端に残る。
ドロワーを開いているあいだは、後ろのページを操作できず、スクロールもできない。
言語は、開いているページのまま切り替えられる。切り替えたあとは、ブラウザの言語より選んだ言語を優先する。 `/` だけをリクエストごとに描くため、Cloudflare Workers のアダプターを使う。
本番の URL は自分のドメインだけにし、workers.dev にある本番の URL は使わない。 PR の変更は、ラベルを付けると、PR ごとのプレビューとして workers.dev の URL で開ける。
検索エンジン向けに、言語ごとのページどうしを `hreflang` で結び、サイトマップと `robots.txt` も配信する。
サイトマップには、言語で振り分けるだけの `/` と、エラーのページを載せない。
エラーのページを除くどのページにも、ページ自身の URL を正規の URL（`canonical`）として書く。
ブログの RSS フィードは言語ごとに分け、記事のタイトル・説明・公開日・URL を新しい順に載せる。本文は載せない。
サイトの URL からもフィードを見つけられるよう、エラーのページを除くどのページにも、フィードの URL をページの言語に合わせて書く。
どれも本番のドメインを付けた URL で書き、ドメインは [`portfolio/astro.config.ts`](../portfolio/astro.config.ts) の `site` から取る。
言語ごとのトップページには、名前・職種・学歴と、GitHub などのプロフィールへのリンクを、構造化データ（`ProfilePage` の JSON-LD）として書く。
記事のページには、タイトル・説明・著者・公開日・更新日を、構造化データ（`BlogPosting` の JSON-LD）として書く。
エラーのページを除くどのページにも、SNS などで共有したときに出るタイトル・説明・画像を、OG のタグで書く。
画像は、記事では記事ごとに、ほかのページでは言語ごとに 1 つを使う。どちらもビルドするときに描く。

存在しない URL を開くと [404 のページ](../portfolio/src/pages/404.astro) を、サーバーでエラーが起きると [500 のページ](../portfolio/src/pages/500.astro) を返す。
どちらもビルドするときに作り、英語で書く。 `/ja/` で始まる存在しない URL には、[日本語のページ](../portfolio/src/pages/ja/404.astro) を返す。 404 のページは、Worker を動かさずに返す。
リクエストごとに描くページを足すときは、[`portfolio/cloudflare.config.ts`](../portfolio/cloudflare.config.ts) の `runWorkerFirst` にもパスを足す。足さないと、そのページは 404 になる。

- [`infra/portfolio/`](../infra/portfolio/): Worker・公開するドメイン・www からのリダイレクトを Terraform で作る
- [デプロイのワークフロー](../.github/workflows/portfolio-deploy.yml): サイトをビルドし、Cloudflare の CLI（`cf`）で Worker にデプロイする
- [プレビューのワークフロー](../.github/workflows/portfolio-preview.yml): ラベルを付けた PR のサイトを、PR ごとのプレビューとしてデプロイする
- [`portfolio/cloudflare.config.ts`](../portfolio/cloudflare.config.ts): デプロイのたびに `cf` が当てる、Worker の設定

main に `portfolio/` の変更が入ると、ワークフローがデプロイする。 Actions の画面から、手動でも動かせる。
手動で動かすときは、main を選ぶ。
デプロイに使う environment `portfolio-production` は、main からしかデプロイできない。
デプロイには本番の URL を記録するので、GitHub にあるデプロイの一覧からサイトを開ける。

## 初めて公開する

デプロイしたことのない Worker には、ドメインを付けられない（Cloudflare の API がエラーコード 100124 を返す）。
そのため、Terraform で Worker だけを作ってワークフローでデプロイし、そのあとドメインを付ける。

1. 「Terraform を実行する」の手順で、`terraform apply -target=cloudflare_worker.portfolio` を実行し、Worker だけを作る
2. 「デプロイのシークレットを登録する」の手順で、environment にシークレットを登録する
3. デプロイのワークフローを、Actions の画面から手動で動かす
4. もう一度 `terraform apply` を実行して、ドメインを付ける

## Terraform を実行する

Terraform は、infra の Dev Container 内で、[`infra/portfolio/`](../infra/portfolio/) に移ってから実行する。 認証情報と state のバケットを用意する手順は、[infra](infra.md) にある。

backend のエンドポイントと変数の値は、アカウントを特定できるため、git で管理しないファイルに書く。

1. [`backend.tfbackend.example`](../infra/portfolio/backend.tfbackend.example) を `backend.tfbackend` にコピーし、アカウント ID を書き換える
2. [`terraform.tfvars.example`](../infra/portfolio/terraform.tfvars.example) を `terraform.tfvars` にコピーし、値を書き換える。値の意味は [`variables.tf`](../infra/portfolio/variables.tf) にある
3. `terraform init -backend-config=backend.tfbackend` で初期化してから、`terraform apply` で作る

ゾーンにリダイレクトのルールセット（`http_request_dynamic_redirect` にある入口のルールセット）がすでにあると、作れずに失敗する。
そのときは、apply の前に `terraform import cloudflare_ruleset.redirects zones/<ゾーン ID>/<ルールセット ID>` で取り込む。
ルールセットの ID は、Cloudflare API の「Get a zone entry point ruleset」で調べる。
取り込むルールセットの名前は、[`redirect.tf`](../infra/portfolio/redirect.tf) の `name` と同じにする。違うと作り直しになる。

Terraform は Worker の入れ物・ドメイン・www からのリダイレクトを管理し、コードはワークフローがデプロイする。 `www.<ホスト名>` への要求は、パスとクエリを保ったまま、`https://<ホスト名>` へ 301 でリダイレクトする。 Worker とドメインは、消すか作り直すことのないよう、[`workers.tf`](../infra/portfolio/workers.tf) で `prevent_destroy` を付けている。 `hostname` や `cloudflare_zone_id` を変えるときと、Worker を消すときは、先に `prevent_destroy` を外す。 workers.dev・プレビューの URL と observability は、デプロイのたびに `cf` が `cloudflare.config.ts` の値にする。

## デプロイのシークレットを登録する

ワークフローは、environment のシークレットにある Cloudflare のトークンとアカウント ID でデプロイする。
本番のデプロイは environment `portfolio-production` の、プレビューは environment `portfolio-preview` のシークレットを使う。
どちらの environment にも、次の 2 つを登録する。

- `CLOUDFLARE_API_TOKEN`: デプロイする Worker だけに `Editor` を付けた、アカウントの API トークン
- `CLOUDFLARE_ACCOUNT_ID`: Cloudflare のアカウント ID。`terraform.tfvars` の `cloudflare_account_id` と同じ値

トークンは、[infra](infra.md) にある Terraform のトークンと分け、デプロイに要る権限だけを付ける。
作る場所は、Cloudflare の「Manage Account」→「Account API Tokens」になる。
アカウントが持つトークンのため、CI/CD に向く。
権限ポリシーは、次の 1 つだけにする。

- 範囲:「Specified Workers」
- Worker: [`cloudflare.config.ts`](../portfolio/cloudflare.config.ts) で `name` に書いたもの。 environment `portfolio-production` のトークンは、[weather](weather.md) と共有するため、weather の Worker も足す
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
gh secret set CLOUDFLARE_API_TOKEN --env portfolio-production
gh secret set CLOUDFLARE_ACCOUNT_ID --env portfolio-production
gh secret set CLOUDFLARE_API_TOKEN --env portfolio-preview
gh secret set CLOUDFLARE_ACCOUNT_ID --env portfolio-preview
```

## PR のプレビュー

PR に `portfolio-preview` のラベルを付けると、ワークフローが PR のサイトをプレビューとしてデプロイする。
プレビューには、Cloudflare Workers の [Previews](https://developers.cloudflare.com/workers/previews/) を使う。本番とは別の環境として PR ごとに作られる。

- URL は `https://<プレビューの名前>-<Worker の名前>.<アカウントのサブドメイン>.workers.dev` になる。プレビューの名前は `pr-<PR の番号>`
- URL は、PR の画面にあるデプロイ（environment は `portfolio-preview`）から開ける
- ラベルを付けたあとは、push するたびにデプロイし直す
- ラベルを外すか PR を閉じると、プレビューを消す。プレビューのないとき（デプロイが途中で止まった PR など）は、ジョブを失敗させずに終える
- プレビューを消すと、その PR のデプロイを inactive にする
- フォークからの PR には、シークレットが渡らないため、デプロイしない
- URL を知っていれば、誰でも開ける。workers.dev の URL には、Cloudflare が `X-Robots-Tag: noindex` を付ける

ラベルを付けた PR では、PR のコードと依存のパッケージを、本番と同じ権限のトークンを渡すジョブで動かす。
このトークンは本番の Worker を書き換えられるので、中身を確認した PR にだけラベルを付ける。

プレビューの URL は、`previewUrls` を有効にした `cloudflare.config.ts` で本番へデプロイしたあとでできる。 `previewUrls` を有効にすると、本番のバージョンごとに付く URL（Version URLs）も workers.dev で開ける。

## ブログの記事を書く

記事は Markdown で書き、[`portfolio/src/content/blog/`](../portfolio/src/content/blog/) に置く。
記事ごとにディレクトリを作り、日本語の本文を `ja.md`、英語の本文を `en.md` に書く。
ディレクトリの名前が、そのまま記事の URL（`/ja/blog/<ディレクトリの名前>/`）になる。名前は英小文字・数字・ハイフンで付ける。

ファイルの先頭には、次の項目を書く。 `updated` は、公開した記事を書き直したときだけ足す。

```markdown
---
title: "ブログを始めました"
description: "このサイトでブログを始めました。記事は Markdown で書いています。"
date: 2026-12-23
updated: 2026-12-25
---

このサイトでブログを始めました。
```

- タイトルは、ページの見出し 1 になる。本文の見出しは、`##` から始める
- 広い画面では、本文の `##` と `###` の見出しを、右の目次に並べる
- 本文の見出しは、その見出しへのリンクになる。見出しのなかにリンクを書くと、そのリンクだけが残る
- `description` は、一覧・記事・検索結果・RSS フィードに出る。記事では、タイトルの下に置く。一覧のカードでは、4 行目から先を省く
- 一覧と、サイドバーにある記事へのリンクは、`date` の新しい順に並べる
- `updated` を書くと、公開した日付の横に更新日が出る
- 書いた Markdown は、`/ja/blog/<ディレクトリの名前>.md` という URL でも、そのまま配信する。検索には記事のページを載せるよう、[`_headers`](../portfolio/public/_headers) で正規の URL を伝える
- Markdown をコピーするボタンと、`.md` の URL へのリンクが、狭い画面では説明の下、広い画面では目次の下に出る。目次を出さない中間の幅では出ない
- どちらかの言語のファイルか、`updated` 以外の項目が欠けていると、ビルドが失敗する
- 記事の OG 画像は、`title` からビルドするときに描く。手で用意する画像はない
- 記事の文章も、ほかの文書と同じ規則で CI が検査する。1 文は、英語でも 100 文字以内にする
- 英語の記事は、文法と言い回しも CI が検査する。内容は [CI](ci.md) にある

書きながら表示を見るには、portfolio の Dev Container 内で `pnpm dev` を実行する。ファイルを保存すると、開いているページに反映される。
フォントは、起動時に [`portfolio/src/`](../portfolio/src/) から集めた文字の分だけを配信する。
あとから足した文字だけが別のフォントで出るときは、`pnpm dev` を起動し直す。
記事の OG 画像も、起動時に描く。足した記事や変えたタイトルは、起動し直すと画像に反映される。

## OG 画像のデザインを変える

どの OG 画像も、黒い背景に色の縁が付いたカードを重ね、カードの右下にアイコンが入る。
記事の画像には、記事のタイトルを書く。左下には、アバターと名前を小さく添える。
ほかのページで使う共通の画像には、タイトルの代わりに名前と職種を書く。
背景とカードは [`portfolio/src/assets/card-backdrop.svg`](../portfolio/src/assets/card-backdrop.svg) に描いてある。
アイコンのファイルは [`portfolio/src/assets/ky.svg`](../portfolio/src/assets/ky.svg) で、黒い絵を白に反転して使う。
デザインは [`portfolio/scripts/card.mts`](../portfolio/scripts/card.mts) にあり、[Satori](https://github.com/vercel/satori) で描く。

- 描いた画像は `portfolio/.astro/og/` にできる。 Git では管理しない。デザインの変更は、`pnpm dev` を起動し直すと、この画像に反映される
- Satori が使える CSS は一部だけで、Tailwind のクラスは使えない
- 日本語のタイトルは、[BudouX](https://github.com/google/budoux) で文節に分け、文節の境目で折り返す。3 行に入らない分は省く
- 画像の URL には、中身から決まるハッシュが入る。タイトルやデザインを変えると URL も変わる
- PR のプレビューでも、OG のタグは本番のドメインにある画像を指す。そのため、新しい画像はマージするまで SNS で確認できない

## プロジェクトのページを更新する

プロジェクトのページは、ビルドのたびに GitHub の GraphQL API からピンを取り、ピンの順に並べる。
取るしくみは [`portfolio/scripts/pins.mts`](../portfolio/scripts/pins.mts) にある。

- 並べるリポジトリを変えるには、GitHub のプロフィールでピンを変え、デプロイのワークフローを Actions の画面から手動で動かす
- 名前と説明も、次のデプロイまで変わらない
- 説明は GitHub に書いたものを使うため、日本語のページでも英語になる
- 見出しに続く紹介文と、検索結果に出る `description` は、[`projects.astro`](../portfolio/src/layouts/projects.astro) に書く
- 非公開のリポジトリと gist は、ピンしても載せない
- GitHub からピンを取れないときと、載せるピンが 1 つもないときは、ビルドが失敗する

API を使うには、環境変数 `GITHUB_TOKEN` にトークンを渡す。ワークフローは、GitHub Actions が発行するトークンを渡している。
トークンはビルドのときだけ使い、公開するファイルと Worker には入れない。

手元でビルドするときは、権限を足していない fine-grained personal access token を作って渡す。
権限を足さなくても、fine-grained のトークンは公開のリポジトリを読める（[Managing your personal access tokens](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens)）。
次のコマンドを実行してトークンを貼り付けると、履歴に残さず、そのシェルの環境変数にできる。

```bash
read -rs GITHUB_TOKEN && export GITHUB_TOKEN
```

トークンを渡さずに `pnpm dev` を動かすと、プロジェクトのページだけがエラーになる。ほかのページは開ける。
トークンは、lint・型の検査・ユニットテストには要らない。

## ページを検査する

PR の検査では、ビルドしたすべてのページを検査する。
検査の一覧と、PR の検査が動くしくみは、[CI](ci.md) にある。
ページを足しても、検査を書き足さなくてよい。
ただし、`title`・`description`・`hreflang`・構造化データのテストには、足したページを書く。

Playwright のテストは、ページをデスクトップとスマートフォンのブラウザで開き、次のことを確認する。
どのページも、ライトとダークの配色でそれぞれ開く。
テストは [`portfolio/e2e/`](../portfolio/e2e/) にある。

- 開いたときに、エラーが出ず、読み込めないファイルもない
- アクセシビリティの違反がない
- 画像の `alt` に、画像だと示す語（「画像」など）がない。 `alt` は配色で変わらないため、ページごとに 1 回だけ確認する
- ページの文字を、配信するフォントですべて描ける。文字は配色で変わらないため、ページごとに 1 回だけ確認する
- どのブラウザでも見た目が同じ
- レイアウトが変わる幅の範囲ごとに、いちばん狭い窓で開いても、ページが窓より横に広がらない。はみ出しは配色で変わらないため、ページと幅ごとに 1 回だけ確認する
- サイト内のリンク先を開ける。リンクは配色で変わらないため、ページごとに 1 回だけ確認する

配色を選ぶメニューは、別のテストで確認する。
キーボードだけで操作できること・選んだ配色を次に開いたときも使うこと・開いたときにアクセシビリティの違反がないことを見る。
「戻る」で出したページが、選び直した配色になることも確認する。
言語を選ぶメニューも、別のテストで確認する。
いまの言語にチェックを付けること・いまの言語を選ぶと読み込み直さず閉じること・開いたときにアクセシビリティの違反がないことを見る。
どちらのメニューも、ボタンのすぐ下に、右端をボタンにそろえて開くことを見る。ページを動かしても、窓の大きさが変わっても、ボタンから離れないことを確認する。
狭い画面のヘッダーも、別のテストで確認する。
ページを動かしても画面の上端に残ること・見出しのリンクで移った先を隠さないこと・カードと重なっても手前に出ることを見る。
ブログとプロジェクトへのリンクも、別のテストで確認する。
押すとそれぞれのページに移ることと、狭い画面でドロワーを閉じているあいだは隠れていることを見る。
ブログの一覧にその言語の記事がすべて並ぶことと、記事の言語を切り替えると同じ記事に移ることも確認する。
サイドバーにある記事へのリンクも、別のテストで確認する。
一覧と同じ記事が同じ順に並ぶこと・開いている記事だけを示すこと・矢印で開け閉めできることを見る。
開け閉めを、同じタブで移った先のページに引き継ぐことも確認する。
ブログの一覧で閉じても、「戻る」で戻ると開いていることも確認する。
狭い画面でドロワーを閉じているあいだは、記事へのリンクと矢印も隠れていることを確認する。
プロジェクトのページは、どちらの言語でも、GitHub の同じリポジトリに同じ順でリンクすることを確認する。
ブログとプロジェクトのカードは、余白もリンクになることを確認する。
資格のバッジと、下端に並べたリンクも、狭い画面でドロワーを閉じているあいだは隠れていることを、別のテストで確認する。
ドロワーを開いているあいだは、Tab で後ろに移れないことと、外を押すと後ろのボタンを動かさずに閉じることも確認する。
後ろのページをスクロールさせないことも確認する。
ドロワーを閉じると、枠を隠して名前だけを読み上げに残すことも確認する。
画面の幅を変えてサイドバーとドロワーが切り替わるときに、どちらも滑って見えないことも確認する。
開いたドロワーがサイドバーに切り替わっても、中身が上下にずれず、影が残らないことも確認する。名前の長さが言語で違うため、ずれは日本語と英語のどちらでも見る。
ブログの RSS フィードも、別のテストで確認する。
その言語の一覧と同じ記事が、同じ順に載ることを見る。どのページも、そのページと同じ言語のフィードを指すことも確認する。
広い画面で、サイドバーの下端にリンクを置いていることも確認する。
記事の目次も、別のテストで確認する。
本文の見出しに順にリンクすること・選んだ見出しだけを強調すること・狭い画面では隠すこと・アクセシビリティの違反がないことを見る。
カード・リンク・目次・メニューの項目は、マウスを乗せて色が変わったときも、アクセシビリティの違反がないことを確認する。
文字のない部分のコントラストは調べないため、アイコンの色は目で確認する。
記事をコピーするボタンと、Markdown へのリンクも、別のテストで確認する。
コピーする中身と配信する中身が元のファイルと同じこと・コピーできたときだけ、少しのあいだ表示を変えること・目次のない中間の幅では隠れることを見る。
配信する Markdown が、ダウンロードされずブラウザで開けることと、正規の URL として記事のページを指すことも確認する。
言語のページを指す `hreflang`・サイトマップ・`robots.txt` も、別のテストで確認する。
ページ自身を指す `canonical` も、別のテストで確認する。
どれも本番のドメインを付けた URL で指すことと、サイトマップには、エラーのページを除いてビルドしたページがすべて載り、`/` は載らないことを見る。
存在しない URL に、URL の言語に合わせた 404 のページを、ステータス 404 で返すことも、別のテストで確認する。
サーバーでエラーが起きたときに 500 のページを返すことは、テストでは確認しない。
ページの `title` と `description` も、言語ごとにその言語で書いているかを確認する。
構造化データも、言語ごとにその言語で書いていることと、指す画像をブラウザで読めることを確認する。
記事の構造化データは、ページに出しているタイトル・日付・説明と合うことを確認する。
共有したときに出る OG のタグも、ページの `title` と `description` に合うことと、指す画像をブラウザで読めることを確認する。記事がそれぞれ別の画像を指すことも確認する。
構造化データが schema.org の定義に合うかは、`schema-dts` の型を付けて、型の検査で確認する。
ブラウザで動く JS が、対象のブラウザで使えない機能を使っていないかは、`lint` のなかで ESLint が検査する。
検査に使うプラグインは、分割代入で取り出した機能を見逃すため、オブジェクトの分割代入も禁止する。
理由は [`portfolio/eslint.config.ts`](../portfolio/eslint.config.ts) のコメントにある。
ページの CSS は、oxlint が読まないので、ESLint で検査する。`lint` は自分で書いたファイルを、`lint:css` はビルドした CSS を検査する。 `.astro` のテンプレートも、oxlint が読まないので、ESLint で検査する。属性の並び順やアクセシビリティも見る。クラスは、テンプレートの `class`・`class:list` に直接書く。`styles` などの変数に書くと、lint で止まる。複数の部品で使うクラスだけは、[`portfolio/src/styles/`](../portfolio/src/styles/) の `.ts` に書いて読み込む。 `<style>` と `style` 属性を書いても、lint で止まる。 `<script>` に JS を直接書いても止まるため、`.ts` のファイルに書いて `src` で読む。
理由は [`portfolio/eslint.config.ts`](../portfolio/eslint.config.ts) のコメントにある。
クラスの色は、[`portfolio/src/styles/global.css`](../portfolio/src/styles/global.css) で決めた名前だけを使える。
デフォルトで Tailwind にある色と影のクラスや、`#fff`・`red` のような色を直接書いたクラスは、lint で止まる。
影なら `shadow-[0_0_4px_#000]` など、値の途中にある色も止まる。
文字サイズも、同じファイルで決めた名前だけを使える。
デフォルトで Tailwind にある `text-sm` などのクラスや、`text-[13px]` のようにサイズを直接書いたクラスは、lint で止まる。
記事の本文では、[`portfolio/src/styles/prose.ts`](../portfolio/src/styles/prose.ts) で、見出しやコードなどの要素ごとにサイズを割り当てる。
フォーカスの枠も、太さとすき間は、`global.css` で決めた名前だけを使える。
値を直接書いた `outline-2` や `outline-offset-[3px]` などのクラスは、lint で止まる。
余白や大きさなどの長さは、`p-[13px]` のように値を直接書くと、lint で止まる。
ほかの箇所とそろえる値は、`global.css` に名前を付けて置く。 1 か所だけで使う値には、`gap-4` など、数字を使ったクラスも書ける。

ページは、[`portfolio/package.json`](../portfolio/package.json) の `preview` で、ビルドしたものを https で配信する。
証明書は自己署名で、ブラウザには証明書のエラーを無視させる。 https で開く理由は、[`portfolio/playwright.config.ts`](../portfolio/playwright.config.ts) のコメントにある。
配信には、`astro preview` ではなく `vite preview` を使い、専用の設定は [`portfolio/vite.preview.config.ts`](../portfolio/vite.preview.config.ts) に書く。理由は、このファイルのコメントにある。

ブラウザは、テストを動かす portfolio のコンテナではなく、[`compose.yaml`](../compose.yaml) にある `playwright` のサービスで動かす。
このサービスは Playwright の公式イメージを使い、ブラウザと OS の依存はイメージに入っている。
イメージの版は、Renovate が `@playwright/test` と同じ PR で上げる。
手元で検査するときは、CI と同じく、先にこのサービスを起動しておく。

```bash
docker compose up --detach --wait playwright
```

PR の検査では、時間を短くするため、ブラウザごとにジョブを分けて並べて動かす。
エラー・アクセシビリティの違反・リンク切れがあると、PR の検査が失敗し、原因を見るためのレポートを成果物（artifact）に上げる。
成果物の名前は、`playwright-report-firefox` のように、ブラウザごとに分ける。

HTML と Lighthouse の検査も、`compose.yaml` のサービスで動かす。
どちらも、CSS の検査と同じく、ビルドしたものを読むため、手元では先にビルドしておく。
ビルドには、「プロジェクトのページを更新する」にあるトークンが要る。

```bash
docker compose run --rm --env GITHUB_TOKEN portfolio pnpm build
docker compose run --rm portfolio pnpm lint:css
docker compose run --rm html-checker
docker compose run --rm lighthouse
docker compose run --rm lighthouse --collect.settings.preset=desktop
```

- `lint:css`: ESLint で、対象のブラウザが対応しない機能を CSS に使っていないことを確認する。Tailwind がクラスから作る CSS も検査するため、元のファイルではなく、ビルドした CSS を読む
- `html-checker`: Nu Html Checker で、HTML・CSS・SVG の誤りと警告がないことを確認する
- `lighthouse`: Lighthouse CI で、性能・アクセシビリティ・ベストプラクティス・SEO・Agentic Browsing の点数が満点であることを確認する。種類ごとの配信サイズが上限を超えず、ほかのオリジンへのリクエストがないことも確認する。CI では、モバイルの設定と、デスクトップのプリセットを引数で渡した設定の、2 とおりを計測する。どちらも、まず 1 回ずつ計測し、基準に届かないページがあったときだけ、回数を増やして計測し直す

基準は [`portfolio/lighthouserc.yaml`](../portfolio/lighthouserc.yaml) にある。 Lighthouse のレポートは、成否によらず、成果物の `lighthouse-report-mobile` と `lighthouse-report-desktop` に上げる。

見た目は、どのブラウザでも同じかを確認する。
比べる画像はリポジトリに置かず、検査のたびに撮る。

- すべてのページを、ライトとダークの配色で撮る。画面の大きさは、デスクトップ・タブレット・スマートフォンに合わせて 3 とおりにし、どのブラウザでも同じにする
- Chromium で撮った画面を基準にして、ほかのブラウザで撮った画面と比べる
- 字形の細部はブラウザごとに違うため、文字と下線は透明にして撮り、文字の形は比べない。要素の位置・大きさ・背景・枠線は比べる
- ブログの記事では、見出し・本文・目次を折り返さずに撮り、折り返す位置は比べない。文字幅がわずかに違うだけで、行数が変わるため
- ブログとプロジェクトのカードも、折り返さずに撮り、折り返す位置は比べない。説明の行数が、ブラウザによって変わるため
- プロジェクトのページでは、紹介文も折り返さずに撮る。文字幅がわずかに違うだけで、行数が変わるため
- 画像も、ブラウザによって画素が違うため、塗りつぶして撮り、位置と大きさだけを比べる。 `alt` を空にした飾りの画像も塗りつぶす
- 違うと PR の検査が失敗し、差分の画像を見るためのレポートを成果物に上げる。名前は `playwright-visual-report-firefox` のように、ブラウザごとに分ける

手元で確認するときも、先にブラウザのサービスを起動し、ビルドに使うトークンを環境変数に入れておく。

```bash
docker compose run --rm --env GITHUB_TOKEN portfolio pnpm test:visual
```

## pnpm の版

pnpm の版は [portfolio の Dockerfile](../.devcontainer/portfolio/Dockerfile) と [`portfolio/package.json`](../portfolio/package.json) の両方に書き、Renovate が同じ PR で両方を更新する。
