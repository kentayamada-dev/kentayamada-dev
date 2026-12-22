export const a1 = Iterator.concat([1], [2]);
export const a2 = new WebTransport("https://example.com/");
export const a3 = globalThis.navigation;
export const b1 = navigation.currentEntry;
export const b2 = new Map([["a", 1]]).getOrInsert("b", 2);
export const b3 = document.startViewTransition().types;
export const c1 = globalThis.cookieStore;
export const c2 = Promise.try((): number => 1);
