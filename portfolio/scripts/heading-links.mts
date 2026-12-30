import type { SatteriProcessorOptions } from "@astrojs/markdown-satteri";

type HastPlugin = NonNullable<SatteriProcessorOptions["hastPlugins"]>[number];

interface HastLike {
  readonly children?: readonly HastLike[];
  readonly tagName?: string;
  readonly type: string;
}

// Lucide の link の 3 つの線を、1 つにつないだもの
// https://github.com/lucide-icons/lucide/blob/1.93.0/icons/link.svg
const chain =
    "m11 6 1.5-1.5a5 5 0 0 1 8.415 3.51A5 5 0 0 1 19.5 11.5L18 13M13 18l-1.5 1.5a5 5 0 0 1-8.415-3.51A5 5 0 0 1 4.5 12.5L6 11M9 15l6-6",
  // リンクのなかにリンクを置くと、ブラウザが外側のリンクを途中で閉じるため、リンクのある見出しを見分けて、包まずに残す
  // https://html.spec.whatwg.org/multipage/parsing.html#parsing-main-inbody
  hasLink = ({ children = [], tagName }: HastLike): boolean =>
    tagName === "a" || children.some((child): boolean => hasLink(child)),
  styles = {
    icon: `
      shrink-0 text-muted opacity-0 block-5 inline-5
      group-hover:opacity-100
      group-focus-visible:opacity-100
    `,
    link: "group flex items-center gap-2 no-underline inline-fit",
  },
  // 記事の見出しの文字を、その見出しへのリンクにする。見出しの id を使うため、id を付けるプラグインより後に並べる
  withHeadingLinks: HastPlugin = {
    element: {
      filter: ["h2", "h3", "h4", "h5", "h6"],
      visit: (node, ctx): void => {
        const {
          children,
          properties: { className, id },
        } = node;
        // クラスの付いた見出しは、脚注の欄に付く、読み上げにだけ使う見出しなので、リンクにすると、見えないリンクに Tab で移れてしまう
        // https://github.com/bruits/satteri/blob/satteri-v0.11.7/crates/satteri-ast/src/emit.rs#L1007-L1010
        if (typeof id !== "string" || className !== undefined || hasLink(node)) {
          return;
        }
        ctx.setField(node, "children", [
          {
            children: [
              { children, properties: {}, tagName: "span", type: "element" },
              {
                children: [
                  { children: [], properties: { d: chain }, tagName: "path", type: "element" },
                ],
                properties: {
                  ariaHidden: "true",
                  className: styles.icon,
                  dataTestid: "heading-link-icon",
                  fill: "none",
                  stroke: "currentColor",
                  strokeLineCap: "round",
                  strokeLineJoin: "round",
                  strokeWidth: "2",
                  viewBox: "0 0 24 24",
                },
                tagName: "svg",
                type: "element",
              },
            ],
            properties: { className: styles.link, href: `#${id}` },
            tagName: "a",
            type: "element",
          },
        ]);
      },
    },
    name: "heading-links",
  };

export { withHeadingLinks };
