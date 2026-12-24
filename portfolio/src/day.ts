// 記事に書いた日付は UTC の 0 時として読まれるため、UTC の日付を YYYY-MM-DD の形で返す
export const dayOf = (date: Readonly<Date>): string => {
  const [day = ""] = date.toISOString().split("T");
  return day;
};
