// Markdown から作る要素にはクラスを付けられないため、囲む要素のクラスから、要素の名前で選んで当てる
export const classes = `
  flex flex-col gap-4 wrap-anywhere
  dark:[&_:is(blockquote,hr,pre,td,th)]:border-zinc-700
  dark:[&_:not(pre)>code]:bg-zinc-800
  [&_:is(blockquote,hr,pre,td,th)]:border-zinc-300
  [&_:not(pre)>code]:rounded-sm [&_:not(pre)>code]:bg-zinc-200 [&_:not(pre)>code]:px-1
  [&_:not(pre)>code]:text-sm
  [&_a]:font-semibold [&_a]:underline [&_a]:underline-offset-4
  [&_blockquote]:border-s-4 [&_blockquote]:ps-4
  [&_h2]:mbs-4 [&_h2]:text-xl [&_h2]:font-semibold
  [&_h3]:mbs-2 [&_h3]:text-lg [&_h3]:font-semibold
  [&_h4]:font-semibold
  [&_ol]:list-decimal [&_ol]:ps-6
  [&_pre]:rounded-md [&_pre]:border [&_pre]:p-4 [&_pre]:text-sm
  [&_td]:border [&_td]:px-2 [&_td]:py-1
  [&_th]:border [&_th]:px-2 [&_th]:py-1 [&_th]:text-start
  [&_ul]:list-disc [&_ul]:ps-6
`;
