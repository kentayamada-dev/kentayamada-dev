import { ESLint } from "eslint";
import { describe, expect, test } from "vitest";

const classOrStyle = "no-restricted-syntax",
  eslint = new ESLint(),
  // .astro のソースを eslint.config.ts の設定で検査し、その規則の指摘の位置を「行:列」で返す
  placesOf = async (rule: string, source: string): Promise<string[]> => {
    const places: string[] = [],
      results = await eslint.lintText(source, { filePath: "src/components/example.astro" });
    for (const { messages } of results) {
      for (const { column, line, ruleId } of messages) {
        // 構文の誤りは規則の名前が付かないため、どの規則を調べるときも返し、検査できなかったことに気づけるようにする
        if (ruleId === rule || ruleId === null) {
          places.push(`${String(line)}:${String(column)}`);
        }
      }
    }
    return places;
  };

describe("テンプレートのクラス", (): void => {
  test("変数や props で渡したクラスと、ほかの属性は報告しない", async (): Promise<void> => {
    await expect(
      placesOf(
        classOrStyle,
        [
          "---",
          "const { class: className } = Astro.props;",
          'const styles = { row: "flex" };',
          "---",
          "<div class={styles.row}></div>",
          "<div class={className}></div>",
          "<div class:list={[styles.row, { [styles.row]: isActive }]}></div>",
          "<div class:list={[items.length === 0 && styles.row]}></div>",
          '<a data-style="compact" href="/" {...attributes}>リンク</a>',
        ].join("\n"),
      ),
    ).resolves.toStrictEqual([]);
  });

  test("class に文字列で書いたクラスを、コンポーネントや式のなかでも報告する", async (): Promise<void> => {
    await expect(
      placesOf(
        classOrStyle,
        [
          '<div class="flex"></div>',
          '<div class={active ? "flex" : styles.row}></div>',
          "<div class=`flex`></div>",
          '<Toggle class="flex" />',
          '{items.map((item) => <li class="flex">{item}</li>)}',
        ].join("\n"),
      ),
    ).resolves.toStrictEqual(["1:12", "2:22", "3:12", "4:15", "5:32"]);
  });

  test("class:list では、配列の文字列とオブジェクトのキーを報告する", async (): Promise<void> => {
    await expect(
      placesOf(classOrStyle, '<div class:list={["flex", { active: isActive }]}></div>'),
    ).resolves.toStrictEqual(["1:19", "1:29"]);
  });
});

describe("テンプレートのスタイル", (): void => {
  test("<style> と style 属性を、どの書き方でも報告する", async (): Promise<void> => {
    await expect(
      placesOf(
        classOrStyle,
        [
          "<style>p { color: red; }</style>",
          "<svg><style is:global>circle { fill: red; }</style></svg>",
          '<div style="color: red"></div>',
          '<Toggle style={{ color: "red" }} />',
          "<div {style}></div>",
          "<div style=`color: red`></div>",
        ].join("\n"),
      ),
    ).resolves.toStrictEqual(["1:1", "2:6", "3:6", "4:9", "5:6", "6:6"]);
  });
});

describe("プラグインの規則", (): void => {
  test("<script> に直接書いた JS を報告する", async (): Promise<void> => {
    await expect(
      placesOf("astro/no-unsafe-inline-scripts", "<script>start();</script>"),
    ).resolves.toStrictEqual(["1:2"]);
  });

  test("代わりの文字のない画像を報告する", async (): Promise<void> => {
    await expect(
      placesOf("astro/jsx-a11y/alt-text", '<img src="/avatar.png" />'),
    ).resolves.toStrictEqual(["1:1"]);
  });
});
