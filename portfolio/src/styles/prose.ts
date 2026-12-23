// 配信しているフォントは斜体がなく、太さも 2 種類だけなので、prose が斜体にする引用と、別の太さにする見出しとリンクを、配信しているものに合わせる。
// 番号と記号の色は、prose の既定ではライトのコントラストが 7:1 に届かないため、本文にそろえる
export const classes = `
  prose wrap-anywhere prose-zinc max-inline-none
  marker:text-current
  dark:prose-invert
  dark:[&_:not(pre)>code]:bg-zinc-800
  prose-headings:font-semibold
  prose-a:font-semibold
  prose-blockquote:font-normal prose-blockquote:not-italic prose-blockquote:[quotes:none]
  prose-code:font-normal
  prose-code:before:content-none
  prose-code:after:content-none
  [&_:not(pre)>code]:rounded-sm [&_:not(pre)>code]:bg-zinc-200 [&_:not(pre)>code]:px-1
`;
