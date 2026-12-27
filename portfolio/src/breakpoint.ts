// 画面の幅がブレークポイント以上かを調べる。幅は、src/styles/global.css の @theme が書き出す変数から読む
export const matchBreakpoint = (name: "md" | "xl"): MediaQueryList => {
  const width = getComputedStyle(document.documentElement).getPropertyValue(`--breakpoint-${name}`);
  return globalThis.matchMedia(`(width >= ${width})`);
};
