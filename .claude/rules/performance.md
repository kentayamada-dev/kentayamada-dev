---
paths:
  - "portfolio/src/**"
---

## 動きや操作を作るとき

JS と、ブラウザによるレイアウトや描画の計算を、できるだけ減らす。

- HTML と CSS だけでできることに、JS を使わない。ポップオーバー・`<details>`・メディアクエリなどで作れないかを、先に調べる
- JS は、フォーカスの移動やキーボードの操作など、HTML と CSS だけでは足りないところにだけ使う
- 動かすのは `translate`・`rotate`・`scale`・`opacity` だけにする。ほかのプロパティを動かすと、フレームごとにレイアウトの計算か描き直しが要る
  - `visibility` は途中の値がなく、切り替わるときに描き直すだけなので、動きが終わるまで遅らせてよい
- スクロールのたびに要素の位置を調べない。`IntersectionObserver` などを使い、変わったときだけ処理する
- JS で位置や大きさを読む処理は、スタイルを書く処理より前にまとめる。あとに読むと、その場でレイアウトの計算が走る
- 減らすと見た目やアクセシビリティを損なうか、対象のブラウザで動かなくなるときは、その内容を示して、ユーザーに選んでもらう

画面の外から滑り込む要素は、次のように書く。閉じた位置は固定し、開くときだけ `translate` で動かす。

<!-- oxfmt は、コードブロックのなかでも class の改行を消して 1 行にまとめるため、整形させない -->

<!-- oxfmt-ignore-start -->

```astro
<div
  class="fixed -inset-s-80 inline-80
    open:translate-x-80
    motion-safe:transition-[translate]"
  popover
>
  …
</div>
```

次のようには書かない。位置を動かすので、フレームごとにレイアウトの計算が走る。

```astro
<div
  class="fixed -inset-s-80 inline-80
    open:inset-s-0
    motion-safe:transition-[inset-inline-start]"
  popover
>
  …
</div>
```

<!-- oxfmt-ignore-end -->

JS で位置を渡すときは、次のように、すべて読んでから書く。

```ts
const box = button.getBoundingClientRect(),
  menuX = box.left + globalThis.scrollX,
  menuY = box.bottom + globalThis.scrollY;
menu.style.setProperty("--menu-x", `${String(menuX)}px`);
menu.style.setProperty("--menu-y", `${String(menuY)}px`);
```

次のようには書かない。1 つ目を書いたあとに `scrollY` を読むので、計算が 1 回増える。

```ts
const box = button.getBoundingClientRect();
menu.style.setProperty("--menu-x", `${String(box.left + globalThis.scrollX)}px`);
menu.style.setProperty("--menu-y", `${String(box.bottom + globalThis.scrollY)}px`);
```

根拠は次の資料にある。

- [Animations guide](https://web.dev/articles/animations-guide): 動かすプロパティの選び方
- [Finer grained control over CSS transforms](https://web.dev/articles/css-individual-transform-properties): `translate` などを個別に動かしても、`transform` と同じように処理される
- [Document: scroll event](https://developer.mozilla.org/en-US/docs/Web/API/Document/scroll_event): スクロールのイベントで重い処理をしない理由
- [Avoid large, complex layouts and layout thrashing](https://web.dev/articles/avoid-large-complex-layouts-and-layout-thrashing): 読む処理を先にまとめる理由
