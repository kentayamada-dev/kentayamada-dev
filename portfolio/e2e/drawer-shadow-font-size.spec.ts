import type { Page } from "@playwright/test";
import { devices, expect, test } from "@playwright/test";

// 検証用。マージしない

interface Difference {
  // 影あり・影なしの画像の、いちばん大きな色の差（0〜255）
  readonly max: number;
  // 差のあるいちばん右の列の、画面の左端からの距離（CSS の px）
  readonly reach: number;
}

const { viewport } = devices["Pixel 10"],
  shades = [
    { colorScheme: "light", name: "ライト", shade: "" },
    { colorScheme: "dark", name: "ダーク", shade: "" },
    // 実際の影は半透明のため、不透明な黒でも測り、薄く残る部分を見つけやすくする
    { colorScheme: "light", name: "不透明な黒", shade: "rgb(0 0 0)" },
  ] as const,
  sizes = [8, 16, 24, 32],
  strip = 96,
  setInset = async (page: Page, inset: string): Promise<void> => {
    await page.evaluate((value): void => {
      const drawer = document.querySelector<HTMLElement>("#profile");
      if (drawer) drawer.style.insetInlineStart = value;
    }, inset);
  },
  shoot = async (page: Page, shadow: string): Promise<string> => {
    await page.evaluate((value): void => {
      const drawer = document.querySelector<HTMLElement>("#profile");
      if (drawer) drawer.style.boxShadow = value;
    }, shadow);
    const image = await page.screenshot({
      animations: "disabled",
      clip: { height: viewport.height, width: strip, x: 0, y: 0 },
    });
    return image.toString("base64");
  },
  compare = async (blank: Page, images: readonly string[]): Promise<Difference> =>
    blank.evaluate(
      async ({ sources, width }): Promise<Difference> => {
        const read = async (source: string): Promise<ImageData> => {
            const image = new Image();
            image.src = `data:image/png;base64,${source}`;
            await image.decode();
            const canvas = document.createElement("canvas");
            canvas.width = image.naturalWidth;
            canvas.height = image.naturalHeight;
            const context = canvas.getContext("2d");
            if (!context) throw new Error("2d のコンテキストがない");
            context.drawImage(image, 0, 0);
            return context.getImageData(0, 0, canvas.width, canvas.height);
          },
          [first, second] = await Promise.all(sources.map(read));
        if (!first || !second || first.width !== second.width) throw new Error("画像がそろわない");
        let max = 0,
          reach = 0;
        for (const [index, value] of first.data.entries()) {
          const gap = Math.abs(value - (second.data[index] ?? 0));
          if (gap > 0) {
            max = Math.max(max, gap);
            reach = Math.max(reach, ((Math.floor(index / 4) % first.width) + 1) * (width / first.width));
          }
        }
        return { max, reach };
      },
      { sources: images, width: strip },
    ),
  measure = async (page: Page, blank: Page, inset: string): Promise<Difference> => {
    await setInset(page, inset);
    return compare(blank, [await shoot(page, ""), await shoot(page, "none")]);
  };

test.describe("文字の大きさと、閉じたドロワーの影", (): void => {
  test.use({ viewport });

  for (const size of sizes) {
    for (const { colorScheme, name, shade } of shades) {
      test(`${String(size)}px・${name}`, async ({ page }, { project }): Promise<void> => {
        await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
        await page.goto("/ja/");
        await page.evaluate(
          async ([fontSize, color]): Promise<void> => {
            const { style } = document.documentElement;
            style.fontSize = `${String(fontSize)}px`;
            if (color) style.setProperty("--color-shade", String(color));
            await document.fonts.ready;
          },
          [size, shade],
        );
        const blank = await page.context().newPage(),
          right = await page.evaluate(
            (): number => document.querySelector("#profile")?.getBoundingClientRect().right ?? NaN,
          ),
          shadow = await page.evaluate((): string => {
            const drawer = document.querySelector("#profile");
            return drawer ? getComputedStyle(drawer).boxShadow : "";
          }),
          current = await measure(page, blank, ""),
          // 変更前の -inset-s-88
          before = await measure(page, blank, "-22rem"),
          // 右端を画面の左端から 24px 外まで近づける。測り方が正しければ、影が写り込む
          control = await measure(page, blank, "calc(-19rem - 24px)");
        await setInset(page, "");
        await page.getByRole("button", { name: "プロフィール" }).click();
        await expect(page.getByRole("heading", { name: "山田健太" })).toBeInViewport();
        await page.waitForFunction(
          (): boolean => document.querySelector("#profile")?.getAnimations().length === 0,
        );
        const opened = await page.evaluate((): { left: number; right: number } => {
          const { left, right: end } = document
            .querySelector("#profile")
            ?.getBoundingClientRect() ?? { left: NaN, right: NaN };
          return { left, right: end };
        });
        console.log(
          `MEASURE ${JSON.stringify({ project: project.name, size, name, right, current, before, control, opened, shadow })}`,
        );

        expect.soft(right).toBeCloseTo(-48, 1);
        expect.soft(control.max).toBeGreaterThan(0);
        expect.soft(opened.left).toBeCloseTo(0, 1);
        // 不透明な黒は、薄く残る部分の大きさを見るためだけに測る
        if (!shade) expect.soft(current).toStrictEqual({ max: 0, reach: 0 });
      });
    }
  }
});
