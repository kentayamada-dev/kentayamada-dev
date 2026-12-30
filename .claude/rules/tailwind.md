---
paths:
  - "portfolio/src/**"
---

## Tailwind のクラスを書くとき

`.astro` のテンプレートでは、`class` 属性にクラスを直接書かない。 oxlint は `.astro` のテンプレートを読まないので、直接書いたクラスは Tailwind の規則で検査されない。
根拠は [`portfolio/oxlint/tailwind.jsonc`](../../portfolio/oxlint/tailwind.jsonc) のコメントにある。
直接書くと、lint で止まる。

クラスは frontmatter や `.ts` の変数に書き、テンプレートからはその変数を参照する。

- 変数の名前は `styles` か `classes` にする。ほかの名前を付けた変数に書いたクラスは、検査されない
- 要素ごとのクラスは、`styles` のオブジェクトにまとめてよい

次のように書く。

```astro
---
const styles = {
  body: "flex flex-col min-block-full",
};
---

<body class={styles.body}>…</body>
```

次のようには書かない。

```astro
<body class="flex flex-col min-block-full">…</body>
```

条件でクラスを変えるときは、`class:list` に `styles` の値を渡す。

## スタイルを書くとき

スタイルは Tailwind のクラスで書く。
全体に効く CSS と、Tailwind で書けないもの（`@keyframes` など）は、[`portfolio/src/styles/global.css`](../../portfolio/src/styles/global.css) だけに置く。

次の書き方は使わない。

- `.astro` の `<style>`: oxlint は CSS を読まないので、検査されない。`is:global` や `define:vars` を付けても同じ。書くと、lint で止まる
- `style` 属性: lint で検査されない。書くと、lint で止まる
- `public/` の CSS を `<link>` で読むこと: Astro の処理を通らないので、ベンダープレフィックスが付かず、縮小されない。Knip も使われていないファイルと報告する
- Sass・Less などのプリプロセッサ: Tailwind と Vite による CSS の処理で足りている

同じ要素に Tailwind のクラスと `.astro` にある `<style>` の CSS が当たると、詳細度に関係なく `<style>` の側が勝つ。 Tailwind はクラスを `@layer utilities` に入れ、レイヤー外の CSS はレイヤー内の CSS より優先されるため。
根拠は Tailwind の [index.css](https://github.com/tailwindlabs/tailwindcss/blob/v4.3.5/packages/tailwindcss/index.css#L1-L5) と [CSS Cascade 5](https://www.w3.org/TR/css-cascade-5/#layer-ordering) にある。

## 余白や大きさの値を決めるとき

2 か所以上でそろえる余白・大きさ・長さは、[`portfolio/src/styles/global.css`](../../portfolio/src/styles/global.css) の `@theme` に名前を付けて置く。
値を変えるときに、1 か所を直せば済むようにするため。

- 名前には、値でなく役割を書く（`--spacing-icon-button` など）
- 1 か所だけで使う値は、`gap-4` など、数字を使ったクラスでよい。値がたまたま同じなだけなら、まとめない
- 長さは、`p-[13px]` のように `[ ]` へ直接書かない。書くと、lint で止まる

ほかの値から決まる値は、`calc()` で書く。「〜を変えるときは合わせる」というコメントで済ませない。
コメントで合わせるのは、TypeScript・テスト・設定ファイルなど、CSS の外にまたがる値だけにする。

次のように書く。ボタンの余白を変えても、線と中身の間隔は 1rem にそろう。

```css
@theme {
  --spacing-icon-button: 0.5rem;
  --spacing-icon-rest: calc(var(--spacing-line) - var(--spacing-icon-button));
  --spacing-line: 1rem;
}
```

次のようには書かない。ボタンの余白だけを変えると、間隔がずれる。

```css
@theme {
  --spacing-icon-button: 0.5rem;
  /* icon-button を変えるときは、合わせる */
  --spacing-icon-rest: 0.5rem;
}
```

次のように分ける。

- 名前を付ける: 線と中身の間隔（ヘッダーとサイドバーでそろえる）
- 名前を付けない: 1 つのメニューだけで使う、項目の余白
- 計算にする: リンクの左端から文字までの幅（余白とアイコンの大きさで決まる）
- コメントで合わせる: `matchMedia` に書く、ブレークポイントの幅（CSS と TypeScript にまたがる）

## 見た目を共有するとき

いつも一緒に変える見た目が重なったら、1 つにまとめる。まとめ方は、重なっているものによって分ける。

- 要素の組み合わせが同じ: Astro の部品を [`portfolio/src/components/`](../../portfolio/src/components/) に作る
- 1 つの要素に付けるクラスだけが同じ: 共通のクラスを [`portfolio/src/styles/`](../../portfolio/src/styles/) の `.ts` に書く

CSS に `.btn-primary` などのクラスを作らない。 oxlint は CSS を読まないので、そこに直接書いた色や長さが止まらない。

次のように書く。

```astro
---
import Section from "@/components/section.astro";
---

<Section heading="ブログ" tag="h1">
  <p>まだ記事がありません。</p>
</Section>
```

部品と同じ形を、次のように書き直さない。見出しの大きさを変えたときに、ここだけが古いまま残る。

```astro
---
const styles = {
  heading: "text-title font-semibold",
  root: "flex flex-col gap-4",
};
---

<section class={styles.root}>
  <h1 class={styles.heading}>ブログ</h1>
  <p>まだ記事がありません。</p>
</section>
```

次のように分ける。

- 部品にする: 見出しと中身を縦に並べる区切り（見出しの大きさと間隔を、いつもそろえる）
- 共通のクラスにする: アイコンだけのボタン（要素は `a` と `button` に分かれ、クラスだけが同じ）
- まとめない: 項目を縦に並べるクラスと、見出しつきの区切りに付けるクラス（値が同じなだけで、役割が違う）
