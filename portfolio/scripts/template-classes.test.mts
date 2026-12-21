import { parse } from "@astrojs/compiler-rs";
import { describe, expect, test } from "vitest";

import { templateClasses } from "./template-classes.mts";

describe("報告しない書き方", (): void => {
  test("変数や props で渡したクラスと、class 以外の属性は報告しない", (): void => {
    expect(
      templateClasses(
        [
          "---",
          "const { class: className } = Astro.props;",
          'const styles = { row: "flex" };',
          "---",
          "<div class={styles.row}></div>",
          "<div class:list={[styles.row, { [styles.row]: isActive }]}></div>",
          "<div class={className}></div>",
          "<div {...attributes}></div>",
          '<a href="/" data-state="open">リンク</a>',
        ].join("\n"),
      ),
    ).toStrictEqual([]);
  });

  test("空のファイルは何も報告しない", (): void => {
    expect(templateClasses("")).toStrictEqual([]);
  });
});

describe("クラスを文字列で書いた箇所", (): void => {
  test("class の文字列は、どの書き方でも報告する", (): void => {
    expect(
      templateClasses(
        [
          '<div class="flex"></div>',
          "<div class=flex></div>",
          '<div class={"flex"}></div>',
          '<div class={active ? "flex" : styles.row}></div>',
          "<div class=`flex`></div>",
        ].join("\n"),
      ),
    ).toStrictEqual(['1:12 "flex"', "2:12 flex", '3:13 "flex"', '4:22 "flex"', "5:12 `flex`"]);
  });

  test("class:list では、配列の文字列とオブジェクトのキーを報告する", (): void => {
    expect(
      templateClasses('<div class:list={["flex", { active: isActive }]}></div>'),
    ).toStrictEqual(['1:19 "flex"', "1:29 active"]);
  });
});

describe("報告する位置と構文の誤り", (): void => {
  test("コンポーネントと式のなかの要素も、日本語のあとでずれずに報告する", (): void => {
    expect(
      templateClasses(
        [
          "---",
          'const 名前 = "山田";',
          "---",
          '<Toggle class="flex" />',
          '{items.map((item) => <li class="flex">{item}</li>)}',
        ].join("\n"),
      ),
    ).toStrictEqual(['4:15 "flex"', '5:32 "flex"']);
  });

  // 構文の誤りを返すと、withastro/oxc のテストで確かめている入力
  // https://github.com/withastro/oxc/blob/e5e100abf1afb9a79ae22f97de32befe4b925d5d/napi/parser/test/astro.test.ts#L161-L169
  test("構文に誤りがあれば、報告する", (): void => {
    expect(
      templateClasses(["---", "const x =", "---", "<div>test</div>"].join("\n")),
    ).not.toStrictEqual([]);
  });
});

describe("検証用", (): void => {
  test("キーを文字列で書いた参照も報告する", (): void => {
    expect(templateClasses('<div class={styles["row"]}></div>')).toStrictEqual(['1:20 "row"']);
  });

  test("class= の直後に > があっても、誤りを返さない", (): void => {
    expect(templateClasses("<div class=></div>")).toStrictEqual([]);
  });

  test("= と > のあいだに空白があれば、誤りを返す", (): void => {
    expect(templateClasses("<div class= ></div>")).not.toStrictEqual([]);
  });

  test("class=> は、名前が = の属性を含む構文木になる", (): void => {
    expect(JSON.stringify(parse("<div class=></div>").ast)).toContain('"name":"="');
  });
});
