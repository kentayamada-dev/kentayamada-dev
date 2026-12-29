export const styles = {
  // カードを a で囲むと、読み上げで説明までリンクの名前になるため、リンクの ::after を、位置の基準にした root いっぱいに広げて、カードのどこでも押せるようにする
  link: "after:absolute after:inset-0",
  list: `
    grid auto-rows-fr gap-4
    xl:grid-cols-2
  `,
  root: `
    relative flex flex-col gap-3 rounded-md border border-line p-box
    hover:bg-card-hover
  `,
};
