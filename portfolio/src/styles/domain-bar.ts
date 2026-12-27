// サイドバーとドロワーで線か余白が違うと、ドロワーを開いたまま画面を広げて切り替わったときに、行の下の中身が上下にずれるため、どちらのドメインの行にも使う。
// ボタンはアイコンの下にも余白を持つため、線の上の余白はそれと足して、線の下の余白（src/components/profile.astro の items）と同じ幅になるようにする。
// ボタンの余白か items の余白を変えるときは、合わせる
export const classes = "flex items-center border-be border-line pbe-2";
