// 閉じたドロワーは画面の外に置くだけなので、キーボードで画面の外のリンクとボタンに移らないよう、画面が md より狭いときは、開いたときだけ見せる。
// 閉じるときは、枠だけが残って滑らないよう、ドロワーが画面の外に出るまで見せておく。長さを変えるときは、src/components/profile.astro の drawer の滑る長さも合わせる。
// 開くときも遅らせると、ブラウザが閉じるボタンにフォーカスを移す時点でまだ隠れていて、移せない。
// 画面が md 以上に広がったときも遅らせると、サイドバーの中身が一瞬消えて見える
export const classes = `
  invisible
  group-open:visible group-open:transition-none
  motion-safe:transition-[visibility]
  md:visible md:transition-none
`;
