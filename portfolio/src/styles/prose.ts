// 配信しているフォントは斜体がなく、太さも 2 種類だけなので、ブラウザに斜体と太字を作らせない。そのままでは本文と見分けられない強調と、標準の太さになるリンクは、太字にする。
// Firefox は、フォントを指定していない箇条書きの記号を専用のフォントで描き、その行だけ高くするため、記号にも本文のフォントを指定する
// https://github.com/mozilla-firefox/firefox/blob/FIREFOX_159_0_RELEASE/servo/components/style/style_adjuster.rs#L807-L822
// 文字サイズは、プラグインがサイズを決めている要素のすべてに、src/styles/global.css で決めたサイズを割り当てる。書かない要素はプラグインのサイズのまま残るため、プラグインを上げて増えたら、ここにも足す。
// 本文より大きい見出しのなかのコードは、prose-code のサイズのままでは見出しより小さくなるため、見出しと同じサイズにする
// https://github.com/tailwindlabs/tailwindcss-typography/blob/v0.5.20/src/styles.js#L235-L439
// 目次から移った見出しが、窓の上の端に付かず、目次の上の端とそろって止まるよう、見出しに scroll-margin を付ける
export const classes = `
  prose text-body/7 wrap-anywhere prose-site [font-synthesis:none] max-inline-none
  marker:font-sans
  prose-headings:scroll-mbs-edge
  prose-h1:text-title
  prose-h2:border-be prose-h2:border-line prose-h2:pbe-2 prose-h2:text-title
  prose-h3:text-heading
  prose-a:font-semibold
  prose-blockquote:[quotes:none]
  prose-figcaption:text-caption
  prose-em:font-semibold
  prose-kbd:text-caption
  prose-code:text-caption prose-code:font-normal
  prose-code:before:content-none
  prose-code:after:content-none
  prose-pre:text-caption/6
  prose-table:text-caption/6
  prose-lead:text-heading
  [&_:is(h1,h2)_code]:text-title
  [&_:not(pre)>code]:rounded-sm [&_:not(pre)>code]:bg-hover [&_:not(pre)>code]:px-1
  [&_h3_code]:text-heading
`;
