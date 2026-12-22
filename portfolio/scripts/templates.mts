import { parse } from "@astrojs/compiler-rs";

interface Diagnostic {
  readonly severity: string;
  readonly text: string;
}

const classAttributes: ReadonlySet<string> = new Set(["class", "class:list"]),
  // 構文木は ESTree の形の JSON を読み込んだもので、型が付かないため、フィールドを unknown として読む
  // https://github.com/withastro/compiler-rs/blob/v0.5.3/packages/compiler/src/types.ts#L111-L117
  fieldsOf = (node: unknown): ReadonlyMap<string, unknown> => {
    if (typeof node !== "object") {
      return new Map<string, unknown>();
    }
    return new Map<string, unknown>(Object.entries(node ?? {}));
  },
  // 書いたまま値になる文字列とテンプレート文字列を集める。class:list のオブジェクトでは、[] で囲まないキーもクラス名になる
  // https://docs.astro.build/en/reference/directives-reference/#classlist
  literalsIn = (node: unknown): unknown[] => {
    const fields = fieldsOf(node),
      type = fields.get("type");
    if (
      (type === "Literal" && typeof fields.get("value") === "string") ||
      type === "TemplateLiteral"
    ) {
      return [node];
    }
    if (type === "Property" && fields.get("computed") === false) {
      return [fields.get("key"), ...literalsIn(fields.get("value"))];
    }
    return [...fields.values()].flatMap((child): unknown[] => literalsIn(child));
  },
  // Astro の構文解析は、class:list のような名前も、名前空間に分けずに 1 つの名前で返す
  // https://github.com/withastro/oxc/blob/e5e100abf1afb9a79ae22f97de32befe4b925d5d/crates/oxc_parser/src/astro/jsx.rs#L661-L679
  literalsInClassAttributes = (node: unknown): unknown[] => {
    const fields = fieldsOf(node),
      name = fieldsOf(fields.get("name")).get("name");
    if (
      fields.get("type") === "JSXAttribute" &&
      typeof name === "string" &&
      classAttributes.has(name)
    ) {
      return literalsIn(fields.get("value"));
    }
    return [...fields.values()].flatMap((child): unknown[] => literalsInClassAttributes(child));
  },
  // ノードを書いた箇所を「行:列 書いた文字列」で返す。位置は UTF-16 の単位に直して返るため、文字列の添字として使える
  // https://github.com/withastro/compiler-rs/blob/v0.5.3/crates/astro_napi/src/lib.rs#L524-L529
  placeOf = (source: string, node: unknown): string => {
    const beginning = 0,
      fields = fieldsOf(node),
      start = Number(fields.get("start")),
      { length: startLine } = source.slice(beginning, start).split("\n"),
      startColumn = start - source.lastIndexOf("\n", start),
      text = source.slice(start, Number(fields.get("end")));
    return `${String(startLine)}:${String(startColumn)} ${text}`;
  },
  // JS か TypeScript を書いた <script> を、is:inline などの属性によらず、すべて集める。JSON を書く <script> は、中身が AstroScript ではなく文字になるため、含まれない
  scriptsIn = (node: unknown): unknown[] => {
    const fields = fieldsOf(node);
    if (
      [...fieldsOf(fields.get("children")).values()].some(
        (child): boolean => fieldsOf(child).get("type") === "AstroScript",
      )
    ) {
      return [node];
    }
    return [...fields.values()].flatMap((child): unknown[] => scriptsIn(child));
  },
  // <style> の開始タグと style 属性を集める。<style> は、中身を JSX ではなく文字として読む要素として、名前が style の JSX の要素になる
  // https://github.com/withastro/oxc/blob/e5e100abf1afb9a79ae22f97de32befe4b925d5d/crates/oxc_parser/src/astro/jsx.rs#L782-L787
  stylesIn = (node: unknown): unknown[] => {
    const fields = fieldsOf(node),
      type = fields.get("type");
    if (
      (type === "JSXOpeningElement" || type === "JSXAttribute") &&
      fieldsOf(fields.get("name")).get("name") === "style"
    ) {
      return [node];
    }
    return [...fields.values()].flatMap((child): unknown[] => stylesIn(child));
  },
  // .astro のテンプレートで、class・class:list の値にクラスを文字列で書いた箇所を「行:列 書いた文字列」で返す。構文に誤りがあれば、そのメッセージも返す。
  // テンプレートは oxlint が読まず、そこに書いたクラスを Tailwind の規則で検査できないため、クラスは frontmatter の変数に書かせる
  // https://github.com/oxc-project/oxc/blob/oxlint_v1.96.0/crates/oxc_linter/src/loader/partial_loader/astro.rs#L23-L32
  templateClasses = (source: string): string[] => {
    const { ast, diagnostics } = parse(source),
      errors: readonly Diagnostic[] = diagnostics;
    return [
      ...errors
        .filter(({ severity }): boolean => severity === "error")
        .map(({ text }): string => text),
      ...literalsInClassAttributes(ast).map((node): string => placeOf(source, node)),
    ];
  },
  // .astro の <script> に書いた JS・TypeScript を 1 つずつ返す。行と列が元のファイルとずれないよう、<script> より前は、改行を残して空白に置き換える。
  // 中身を set:html で渡す空の <script> は、ESLint が型の情報を付けて検査できるファイルの数の上限に数えられるため、返さない
  // https://github.com/typescript-eslint/typescript-eslint/blob/v8.76.0/docs/packages/Parser.mdx?plain=1#L486-L488
  templateScripts = (source: string): string[] => {
    const { ast } = parse(source);
    return scriptsIn(ast)
      .map((node): string => {
        const beginning = 0,
          fields = fieldsOf(node),
          from = Number(fieldsOf(fields.get("openingElement")).get("end")),
          padding = source.slice(beginning, from).replaceAll(/[^\n]/gv, " "),
          to = Number(fieldsOf(fields.get("closingElement")).get("start"));
        return `${padding}${source.slice(from, to)}`;
      })
      .filter((script): boolean => script.trim() !== "");
  },
  // .astro のテンプレートで、<style> と style 属性を書いた箇所を「行:列 書いた文字列」で返す。構文の誤りは、同じファイルに使う templateClasses が返すため、返さない。
  // <style> の CSS と style 属性は oxlint が読まず、検査できないため、スタイルは Tailwind のクラスで書かせる
  // https://github.com/oxc-project/oxc/blob/oxlint_v1.96.0/crates/oxc_linter/src/loader/partial_loader/astro.rs#L23-L32
  templateStyles = (source: string): string[] => {
    const { ast } = parse(source);
    return stylesIn(ast).map((node): string => placeOf(source, node));
  };

export { templateClasses, templateScripts, templateStyles };
