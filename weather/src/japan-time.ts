// 日本時間は夏時間がなく、UTC より 1 年中 9 時間（ミリ秒）進んでいる
const japanOffset = 32_400_000,
  // 引数の at は UNIX 時間のミリ秒。返す Date の UTC の日時が、日本時間の日時になる
  japanTime = (at: number): Date => new Date(at + japanOffset);

export { japanTime };
