---
paths:
  - "portfolio/src/content/**"
  - "portfolio/src/layouts/**"
  - "portfolio/src/pages/**"
---

## ページを足すとき

AI の検索や回答向け（AIO・LLMO）だけの対応はなく、検索エンジン向けの対応（SEO）で兼ねる。
次の項目が漏れていないかを、足したページごとに確認する。
文の中身が合っているかと、JSON-LD の書き忘れは、CI で検査されない。

- `title`: 見出し 1 の文で始め、ほかのページと違う文にする
- `description`: ページの内容を、そのページの言語で要約する。ほかのページと同じ文は使わない
- 言語: 同じページを、すべての言語で作る。 `hreflang` には、ページがない言語の URL も書かれるため
- JSON-LD: [Google の検索ギャラリー](https://developers.google.com/search/docs/appearance/structured-data/search-gallery) に合う種類があれば書く。なければ書かない
- テスト: ページを名指しで見る [`i18n.spec.ts`](../../portfolio/e2e/i18n.spec.ts) と [`structured-data.spec.ts`](../../portfolio/e2e/structured-data.spec.ts) に、足したページを書く

`canonical` とサイトマップは、ビルドしたすべてのページを CI が検査するので、テストを書き足さなくてよい。

`title` は、次のように分ける。

- 書く: `ブログを始めました | 山田健太`（見出し 1 の文と名前）
- 書かない: `山田健太`（どのページなのかがわからない）

JSON-LD は、次のように分ける。

- 書く: 記事のページに `BlogPosting`
- 書く: 本人を紹介するトップページに `ProfilePage`
- 書かない: ブログの一覧（対応する機能がない）

## AI の検索や回答向けの対応

`llms.txt` や AI 専用の構造化データは足さない。 Google は、AI による概要に載せる条件として、特別なファイルやマークアップを求めていない。
根拠は [Google のドキュメント](https://developers.google.com/search/docs/appearance/ai-features) にある。

[`robots.txt`](../../portfolio/src/pages/robots.txt.ts) では、AI のクローラーも含め、すべて許可している。拒む設定は、ユーザーの許可を得てから足す。
