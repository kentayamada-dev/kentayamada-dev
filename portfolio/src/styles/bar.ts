// ドロワーを開いたまま md 以上に広げたときに、下の名前が上下にずれないよう、ヘッダーとドロワーの上の行で、線と下の余白をそろえる。
// ボタンはアイコンの下にも余白を持つため、線の上の余白はそれと足して、線の下の余白（src/components/profile.astro の items）と同じ幅になるようにする。
// ボタンの余白か items の余白を変えるときは、合わせる
export const classes = "flex items-center border-be border-line pbe-2";
