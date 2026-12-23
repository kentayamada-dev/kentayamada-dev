// 配信しているフォントは斜体がなく、太さも 2 種類だけなので、ブラウザに斜体と太字を作らせない。そのままでは本文と見分けられない強調と、標準の太さになるリンクは、太字にする。
// 番号と記号の色は、prose の既定ではライトのコントラストが 7:1 に届かないため、本文にそろえる
export const classes = `
  prose wrap-anywhere prose-zinc [font-synthesis:none] max-inline-none
  marker:text-current
  dark:prose-invert
  dark:[&_:not(pre)>code]:bg-zinc-800
  prose-a:font-semibold
  prose-blockquote:[quotes:none]
  prose-em:font-semibold
  prose-code:font-normal
  prose-code:before:content-none
  prose-code:after:content-none
  [&_:not(pre)>code]:rounded-sm [&_:not(pre)>code]:bg-zinc-200 [&_:not(pre)>code]:px-1
`;
