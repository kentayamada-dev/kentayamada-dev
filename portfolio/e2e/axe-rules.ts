// 既定では動かない WCAG 2.2・AAA・試験中の規則も動かす。deprecated の規則は、axe-core の次の major で消えるため入れない。
// 依存の axe-core を上げたら、既定で動かない規則が増えていないか確かめる
// https://github.com/dequelabs/axe-core/blob/v4.14.1/doc/rule-descriptions.md?plain=1#L88-L163
export const axeRules = {
  "color-contrast-enhanced": { enabled: true },
  "css-orientation-lock": { enabled: true },
  "focus-order-semantics": { enabled: true },
  "hidden-content": { enabled: true },
  "identical-links-same-purpose": { enabled: true },
  "meta-refresh-no-exceptions": { enabled: true },
  "p-as-heading": { enabled: true },
  "table-fake-caption": { enabled: true },
  "target-size": { enabled: true },
  "td-has-header": { enabled: true },
};
