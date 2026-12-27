// 閉じたドロワーは画面の外に置くだけなので、キーボードで画面の外のリンクとボタンに移らないよう、画面が md より狭いときは、開いたときだけ見せる。
// 閉じるときは、枠だけが残って滑らないよう、ドロワーが画面の外に出るまで見せておく。長さを変えるときは、src/components/profile.astro の drawer の transition も合わせる。
// 開くときも遅らせると、ブラウザが閉じるボタンにフォーカスを移す時点でまだ隠れていて、移せない
export const classes = `
  invisible
  group-open:visible group-open:transition-none
  motion-safe:transition-[visibility]
  md:visible
`;
