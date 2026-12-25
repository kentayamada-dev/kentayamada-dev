import type { ViewportSize } from "@playwright/test";
import { devices, expect, test } from "@playwright/test";

import { pages } from "./built-pages.ts";

interface Overflow {
  readonly overflow: string;
  readonly width: number;
}

// 窓が狭いほど、行に並べた中身の余りが減ってはみ出しやすいため、レイアウトが変わる md と xl で分けた幅の範囲ごとに、いちばん狭い幅で見る
const narrowestViewports: readonly ViewportSize[] = [
    devices["Pixel 10"].viewport,
    devices["iPad Mini"].viewport,
    devices["Desktop Chrome"].viewport,
  ],
  // ページが窓より横に何ピクセル広いかを返す。
  // ページのなかで動く関数だが、e2e は Node の環境で lint するので、ブラウザのグローバル変数は globalThis から取る
  readOverflow = async (): Promise<string> => {
    const {
      document: { documentElement, fonts },
    } = globalThis;
    // Noto Sans JP に切り替わるまでは、load のあとも代わりのフォントで描かれ、文字の幅が違うため、フォントを読み終えてから測る
    await fonts.ready;
    return `${String(documentElement.scrollWidth - documentElement.clientWidth)}px`;
  };

// はみ出しは配色で変わらないため、配色ごとには分けない
test.describe("どのページも、いちばん狭い窓で横に広がらない", { tag: "@pages" }, (): void => {
  // 全ページのタブを 1 つのブラウザで同時に開くと、ページが増えるほど遅くなり、CI の遅いマシンの WebKit が制限時間に間に合わなくなるため、ページごとにテストを分ける
  // https://github.com/microsoft/playwright/blob/v1.66.0/docs/src/test-timeouts-js.md?plain=1#L10
  for (const { path } of pages) {
    test(path, async ({ context }): Promise<void> => {
      const overflows = await Promise.all(
        narrowestViewports.map(async (viewport): Promise<Overflow> => {
          const tab = await context.newPage();
          await tab.setViewportSize(viewport);
          await tab.goto(path);
          return { overflow: await tab.evaluate(readOverflow), width: viewport.width };
        }),
      );

      expect
        .soft(overflows)
        .toStrictEqual(
          narrowestViewports.map(({ width }): Overflow => ({ overflow: "0px", width })),
        );
    });
  }
});
