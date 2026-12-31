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
  test("直接書いたクラスと、読み込んだクラスや props は報告しない", async (): Promise<void> => {
    await expect(
      placesOf(
        classOrStyle,
        [
          "---",
          'import { classes as button } from "@/styles/icon-button.ts";',
          "const { class: className } = Astro.props;",
          "---",
          '<div class="flex"></div>',
          "<div class={className}></div>",
          '<div class:list={[button, isActive && "flex", { "ps-4": isActive }]}></div>',
          '<a data-style="compact" href="/" {...attributes}>リンク</a>',
        ].join("\n"),
      ),
    ).resolves.toStrictEqual([]);
  });

  test("変数に書いたクラスを報告する", async (): Promise<void> => {
    await expect(
      placesOf(
        classOrStyle,
        [
          "---",
          'const styles = { row: "flex" };',
          'const classes = "flex";',
          'const className = "flex";',
          "---",
          "<div class={styles.row}></div>",
        ].join("\n"),
      ),
    ).resolves.toStrictEqual(["2:7", "3:7", "4:7"]);
  });

  test("Tailwind のプラグインが読まない書き方を報告する", async (): Promise<void> => {
    await expect(
      placesOf(
        classOrStyle,
        [
          "<div class=`flex`></div>",
          "<div class:list=`flex`></div>",
          "<div class:list={[{ flex: isActive }]}></div>",
        ].join("\n"),
      ),
    ).resolves.toStrictEqual(["1:6", "2:6", "3:21"]);
  });
});

describe("Tailwind の規則", (): void => {
  test("存在しないクラスを、コンポーネントや式、class:list のなかでも報告する", async (): Promise<void> => {
    await expect(
      placesOf(
        "better-tailwindcss/no-unknown-classes",
        [
          '<div class="flex unknown-a"></div>',
          '<Toggle class="unknown-b" />',
          '{items.map((item) => <li class="unknown-c">{item}</li>)}',
          '<div class:list={["unknown-d", { "unknown-e": isActive }]}></div>',
        ].join("\n"),
      ),
    ).resolves.toStrictEqual(["1:18", "2:16", "3:33", "4:20", "4:35"]);
  });

  test("値を直接書いた色・文字サイズ・フォーカスの枠・長さだけを報告する", async (): Promise<void> => {
    await expect(
      placesOf(
        "better-tailwindcss/no-restricted-classes",
        [
          '<p class="bg-[#fff]"></p>',
          '<p class="bg-[red]"></p>',
          '<p class="text-[13px]"></p>',
          '<p class="outline-2"></p>',
          '<p class="p-[13px]"></p>',
          '<p class="bg-page text-caption block-dvh min-[600px]:p-4"></p>',
        ].join("\n"),
      ),
    ).resolves.toStrictEqual(["1:11", "2:11", "3:11", "4:11", "5:11"]);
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
