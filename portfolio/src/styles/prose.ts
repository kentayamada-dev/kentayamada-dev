// 配信しているフォントは斜体がなく、太さも 2 種類だけなので、ブラウザに斜体と太字を作らせない。そのままでは本文と見分けられない強調と、標準の太さになるリンクは、太字にする。
// 番号と記号の色は、prose の既定ではライトのコントラストが 7:1 に届かないため、本文にそろえる。
// Firefox は、フォントを指定していない箇条書きの記号を専用のフォントで描き、その行だけ高くするため、記号にも本文のフォントを指定する
// https://github.com/mozilla-firefox/firefox/blob/FIREFOX_159_0_RELEASE/servo/components/style/style_adjuster.rs#L807-L822
// 目次から移った見出しが、窓の上の端に付かないよう、見出しに scroll-margin を付ける
export const classes = `
  prose wrap-anywhere prose-zinc [font-synthesis:none] max-inline-none
  marker:font-sans marker:text-current
  dark:prose-invert
  dark:[&_:not(pre)>code]:bg-zinc-700/70
  prose-headings:scroll-mbs-4
  prose-a:font-semibold
  prose-blockquote:[quotes:none]
  prose-em:font-semibold
  prose-code:font-normal
  prose-code:before:content-none
  prose-code:after:content-none
  [&_:not(pre)>code]:rounded-sm [&_:not(pre)>code]:bg-zinc-200 [&_:not(pre)>code]:px-1
`;
