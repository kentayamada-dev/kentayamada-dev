import { describe, expect, test } from "vitest";

import { templateClasses, templateScripts, templateStyles } from "./templates.mts";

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

  test("クラスで書いたスタイルと、<script> の define:vars は報告しない", (): void => {
    expect(
      templateStyles(
        [
          "---",
          'const styles = { row: "flex" };',
          "---",
          '<div class={styles.row} data-style="compact"></div>',
          "<script is:inline define:vars={{ key }}>localStorage.getItem(key);</script>",
          '<script>document.body.style.color = "red";</script>',
        ].join("\n"),
      ),
    ).toStrictEqual([]);
  });

  test("空のファイルは何も報告しない", (): void => {
    expect(templateClasses("")).toStrictEqual([]);
    expect(templateStyles("")).toStrictEqual([]);
    expect(templateScripts("")).toStrictEqual([]);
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

describe("スタイルを書いた箇所", (): void => {
  test("<style> は、属性を付けても、SVG のなかでも報告する", (): void => {
    expect(
      templateStyles(
        [
          "<style>p { color: red; }</style>",
          "<style is:global>p { color: red; }</style>",
          "<style define:vars={{ color }}>p { color: var(--color); }</style>",
          "<svg><style>circle { fill: red; }</style></svg>",
        ].join("\n"),
      ),
    ).toStrictEqual([
      "1:1 <style>",
      "2:1 <style is:global>",
      "3:1 <style define:vars={{ color }}>",
      "4:6 <style>",
    ]);
  });

  test("style 属性は、文字列でもオブジェクトでも、コンポーネントに渡しても報告する", (): void => {
    expect(
      templateStyles(
        [
          '<div style="color: red"></div>',
          '<div style={{ color: "red" }}></div>',
          '<Toggle style="color: red" />',
        ].join("\n"),
      ),
    ).toStrictEqual([
      '1:6 style="color: red"',
      '2:6 style={{ color: "red" }}',
      '3:9 style="color: red"',
    ]);
  });
});

describe("<script> の取り出し", (): void => {
  test("書いた JS を、元のファイルと同じ行と列に置いて、1 つずつ返す", (): void => {
    expect(
      templateScripts(
        [
          "<p>絵</p><script>",
          "  start();",
          "</script>",
          "<script is:inline>restore();</script>",
        ].join("\n"),
      ).map((script): string => script.replaceAll(" ", "·")),
    ).toStrictEqual([
      ["················", "··start();", ""].join("\n"),
      ["················", "··········", "·········", "··················restore();"].join("\n"),
    ]);
  });

  test("JSON の <script>・空の <script>・コメントや文字列のなかの <script> は返さない", (): void => {
    expect(
      templateScripts(
        [
          "---",
          'const example = "<script>start();</script>";',
          "---",
          '<script type="application/ld+json">{ "name": "山田" }</script>',
          '<script type="application/ld+json" set:html={profile} />',
          "<script is:inline set:html={restore} />",
          "<script is:inline></script>",
          "{/* <script>start();</script> */}",
        ].join("\n"),
      ),
    ).toStrictEqual([]);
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
