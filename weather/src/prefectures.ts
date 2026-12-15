// 府県天気予報（Ｒ１）の電文から天気と気温を読む場所。画像の URL にある名前（/saitama.svg の saitama）から引く。
// 天気は都道府県庁所在地を含む地域（一次細分区域）、気温は都道府県庁所在地の地点のものを使う。
// 北海道と沖縄は電文を出す予報区が分かれているため、道庁と県庁の所在地を含む予報区の電文を使う。
// コードは、2026 年 12 月 15 日に取得した各予報区の電文にあるもの
interface Prefecture {
  // 3 時間ごとの天気を読む地域のコード
  readonly area: string;
  // 画像に書く名前
  readonly name: string;
  // 電文を出す予報区のコード。電文の URL の末尾に付く
  readonly office: string;
  // 朝の最低気温と日中の最高気温を読む地点のコード
  readonly station: string;
}

const prefectures: ReadonlyMap<string, Prefecture> = new Map<string, Prefecture>([
  ["hokkaido", { area: "016010", name: "Hokkaido", office: "016000", station: "14163" }],
  ["aomori", { area: "020010", name: "Aomori", office: "020000", station: "31312" }],
  ["iwate", { area: "030010", name: "Iwate", office: "030000", station: "33431" }],
  ["miyagi", { area: "040010", name: "Miyagi", office: "040000", station: "34392" }],
  ["akita", { area: "050010", name: "Akita", office: "050000", station: "32402" }],
  ["yamagata", { area: "060010", name: "Yamagata", office: "060000", station: "35426" }],
  ["fukushima", { area: "070010", name: "Fukushima", office: "070000", station: "36127" }],
  ["ibaraki", { area: "080010", name: "Ibaraki", office: "080000", station: "40201" }],
  ["tochigi", { area: "090010", name: "Tochigi", office: "090000", station: "41277" }],
  ["gunma", { area: "100010", name: "Gunma", office: "100000", station: "42251" }],
  ["saitama", { area: "110010", name: "Saitama", office: "110000", station: "43241" }],
  ["chiba", { area: "120010", name: "Chiba", office: "120000", station: "45212" }],
  ["tokyo", { area: "130010", name: "Tokyo", office: "130000", station: "44132" }],
  ["kanagawa", { area: "140010", name: "Kanagawa", office: "140000", station: "46106" }],
  ["niigata", { area: "150010", name: "Niigata", office: "150000", station: "54232" }],
  ["toyama", { area: "160010", name: "Toyama", office: "160000", station: "55102" }],
  ["ishikawa", { area: "170010", name: "Ishikawa", office: "170000", station: "56227" }],
  ["fukui", { area: "180010", name: "Fukui", office: "180000", station: "57066" }],
  ["yamanashi", { area: "190010", name: "Yamanashi", office: "190000", station: "49142" }],
  ["nagano", { area: "200010", name: "Nagano", office: "200000", station: "48156" }],
  ["gifu", { area: "210010", name: "Gifu", office: "210000", station: "52586" }],
  ["shizuoka", { area: "220010", name: "Shizuoka", office: "220000", station: "50331" }],
  ["aichi", { area: "230010", name: "Aichi", office: "230000", station: "51106" }],
  ["mie", { area: "420010", name: "Mie", office: "240000", station: "53133" }],
  ["shiga", { area: "250010", name: "Shiga", office: "250000", station: "60216" }],
  ["kyoto", { area: "260010", name: "Kyoto", office: "260000", station: "61286" }],
  ["osaka", { area: "270000", name: "Osaka", office: "270000", station: "62078" }],
  ["hyogo", { area: "280010", name: "Hyogo", office: "280000", station: "63518" }],
  ["nara", { area: "290010", name: "Nara", office: "290000", station: "64036" }],
  ["wakayama", { area: "300010", name: "Wakayama", office: "300000", station: "65042" }],
  ["tottori", { area: "310010", name: "Tottori", office: "310000", station: "69122" }],
  ["shimane", { area: "320010", name: "Shimane", office: "320000", station: "68132" }],
  ["okayama", { area: "330010", name: "Okayama", office: "330000", station: "66408" }],
  ["hiroshima", { area: "340010", name: "Hiroshima", office: "340000", station: "67437" }],
  ["yamaguchi", { area: "350020", name: "Yamaguchi", office: "350000", station: "81286" }],
  ["tokushima", { area: "360010", name: "Tokushima", office: "360000", station: "71106" }],
  ["kagawa", { area: "370000", name: "Kagawa", office: "370000", station: "72086" }],
  ["ehime", { area: "380010", name: "Ehime", office: "380000", station: "73166" }],
  ["kouchi", { area: "390010", name: "Kochi", office: "390000", station: "74182" }],
  ["fukuoka", { area: "400010", name: "Fukuoka", office: "400000", station: "82182" }],
  ["saga", { area: "410010", name: "Saga", office: "410000", station: "85142" }],
  ["nagasaki", { area: "420010", name: "Nagasaki", office: "420000", station: "84496" }],
  ["kumamoto", { area: "430010", name: "Kumamoto", office: "430000", station: "86141" }],
  ["oita", { area: "440010", name: "Oita", office: "440000", station: "83216" }],
  ["miyazaki", { area: "450010", name: "Miyazaki", office: "450000", station: "87376" }],
  ["kagoshima", { area: "460010", name: "Kagoshima", office: "460100", station: "88317" }],
  ["okinawa", { area: "471010", name: "Okinawa", office: "471000", station: "91197" }],
]);

export type { Prefecture };

export { prefectures };
