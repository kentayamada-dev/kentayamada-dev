export const readHrefs = (
  elements: readonly Readonly<Pick<Element, "getAttribute">>[],
): (string | null)[] => elements.map((element): string | null => element.getAttribute("href"));
