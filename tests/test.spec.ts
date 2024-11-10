import { test, expect, Page } from "@playwright/test";

interface IPosition {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

interface IDrawRectangle {
  page: Page;
  position: IPosition;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const drawRectangle = async ({ page, position }: IDrawRectangle) => {
  const canvas = page.locator("#canvas");

  const boundingBox = await canvas.boundingBox();
  if (boundingBox == null) {
    throw Error("Could not get canvas bounding box.");
  }

  const startX = boundingBox.x + position.left;
  const startY = boundingBox.y + position.top;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) {
    await page.mouse.move(startX + i * 10, startY + i * 10);
    await page.waitForTimeout(100);
  }
  await page.mouse.up();
};

test.describe("drawing", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("http://localhost:8000/dist");
  });

  test("user can draw a basic shape on the canvas shape on the canvas", async ({
    page,
  }) => {
    const canvas = page.locator("#canvas");
    await expect(canvas).toBeVisible();

    const boundingBox = await canvas.boundingBox();
    if (boundingBox == null) {
      throw Error("Could not get canvas bounding box.");
    }

    await page.mouse.move(boundingBox.x + 100, boundingBox.y + 100);
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) {
      await page.mouse.move(
        boundingBox.x + 100 + i * 10,
        boundingBox.y + 100 + i * 10,
      );
      await page.waitForTimeout(100);
    }
    await page.mouse.up();
    await expect(page).toHaveScreenshot();
  });

  test("user can select a basic shape on the canvas shape on the canvas", async ({
    page,
  }) => {
    const position = { top: 100, right: 100, bottom: 100, left: 100 };
    await drawRectangle({ page, position });

    await sleep(3000);

    const selectObjectButton = await page.getByText("Select object");
    await selectObjectButton.click();
    await page.locator("#canvas").click({
      position: {
        x: position.left + position.left / 2,
        y: position.top + position.top / 2,
      },
    });

    await expect(page).toHaveScreenshot();
  });
});
