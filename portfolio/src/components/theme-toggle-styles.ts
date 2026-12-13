export const styles = {
  // 文字の幅に端数が出ると、枠を描く位置がブラウザごとに 1px ずれるため、使う側が渡すどの言語の文字も収まる整数の幅を最小にする。幅を変えるときは、渡している文字が収まるか確かめる
  button: `
    rounded-md border border-zinc-300 px-4 py-2 text-zinc-900 min-inline-36
    dark:border-zinc-700 dark:text-zinc-50
  `,
};
