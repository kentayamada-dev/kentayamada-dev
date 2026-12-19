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
  // .astro のテンプレートで、class・class:list の値にクラスを文字列で書いた箇所を「行:列 書いた文字列」で返す。構文に誤りがあれば、そのメッセージも返す。
  // テンプレートは oxlint が読まず、そこに書いたクラスを Tailwind の規則で検査できないため、クラスは frontmatter の変数に書かせる
  // https://github.com/oxc-project/oxc/blob/oxlint_v1.96.0/crates/oxc_linter/src/loader/partial_loader/astro.rs#L23-L32
  templateClasses = (source: string): string[] => {
    const { ast, diagnostics } = parse(source),
      beginning = 0,
      errors: readonly Diagnostic[] = diagnostics,
      // 位置は UTF-16 の単位に直して返るため、文字列の添字として使える
      // https://github.com/withastro/compiler-rs/blob/v0.5.3/crates/astro_napi/src/lib.rs#L524-L529
      places = literalsInClassAttributes(ast).map((node): string => {
        const fields = fieldsOf(node),
          start = Number(fields.get("start")),
          { length: startLine } = source.slice(beginning, start).split("\n"),
          startColumn = start - source.lastIndexOf("\n", start),
          text = source.slice(start, Number(fields.get("end")));
        return `${String(startLine)}:${String(startColumn)} ${text}`;
      });
    return [
      ...errors
        .filter(({ severity }): boolean => severity === "error")
        .map(({ text }): string => text),
      ...places,
    ];
  };

export { templateClasses };
