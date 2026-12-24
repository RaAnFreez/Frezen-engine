import { expect, test } from "@playwright/test";

async function waitForIsland(page: import("@playwright/test").Page) {
  const status = page.locator(".engine-status");
  await expect(status).toHaveAttribute("data-status", "ready", { timeout: 35_000 });
  await expect(
    page.getByLabel("Interactive isometric Japanese countryside island")
  ).toBeVisible();
}

test("captures the island at crisp 2x and 4x integer zoom", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  const startedAt = Date.now();
  await page.goto("/");
  await waitForIsland(page);
  testInfo.annotations.push({
    type: "engine-ready-ms",
    description: String(Date.now() - startedAt)
  });

  const canvas = page.locator("canvas.island-canvas");
  await expect(canvas).toHaveCSS("image-rendering", "pixelated");
  await expect(page.getByText("2×", { exact: true })).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("pixel-review/island-2x.png"),
    animations: "disabled"
  });

  await page.getByRole("button", { name: "Zoom in" }).click();
  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect(page.getByText("4×", { exact: true })).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("pixel-review/island-4x.png"),
    animations: "disabled"
  });

  expect(pageErrors).toEqual([]);
});

test("keeps the editor usable and avoids horizontal overflow on common screens", async ({ page }) => {
  const viewports = [
    { width: 320, height: 720 },
    { width: 390, height: 844 },
    { width: 768, height: 900 },
    { width: 1280, height: 900 }
  ];

  await page.goto("/");
  await waitForIsland(page);

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    const dimensions = await page.evaluate(() => ({
      viewportWidth: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      dock: document.querySelector(".bottom-dock")?.getBoundingClientRect().toJSON(),
      toggle: document.querySelector(".build-toggle")?.getBoundingClientRect().toJSON()
    }));

    expect(dimensions.documentWidth, `horizontal overflow at ${viewport.width}px`)
      .toBeLessThanOrEqual(dimensions.viewportWidth);
    expect(dimensions.dock?.left ?? -1).toBeGreaterThanOrEqual(0);
    expect(dimensions.dock?.right ?? Infinity).toBeLessThanOrEqual(viewport.width + 1);
    expect(dimensions.toggle?.left ?? -1).toBeGreaterThanOrEqual(0);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: /DECORATE ISLAND/ }).click();
  await expect(page.getByRole("complementary", { name: "Island decoration editor" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Redo" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Export JSON" })).toBeVisible();
  await expect(page.getByLabel("Import island JSON save")).toBeAttached();

  const unnamedButtons = await page.locator("button").evaluateAll((buttons) =>
    buttons.filter((button) =>
      !button.getAttribute("aria-label") && !button.textContent?.trim()
    ).length
  );
  expect(unnamedButtons).toBe(0);
});

test("exports, imports and resets a layout with undo recovery", async ({ page }) => {
  await page.goto("/");
  await waitForIsland(page);
  await page.getByRole("button", { name: /DECORATE ISLAND/ }).click();

  const sampleSave = {
    format: "komorebi-island",
    version: 1,
    grid: { columns: 32, rows: 28 },
    decorations: [
      { id: "playwright-bamboo", type: "bamboo_cluster", col: 2, row: 2 }
    ]
  };

  await page.getByLabel("Import island JSON save").setInputFiles({
    name: "komorebi-test-save.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(sampleSave))
  });
  await expect(page.getByRole("status").filter({ hasText: "Imported 1 decorations." }))
    .toBeVisible();
  await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export JSON" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^komorebi-island-\d{4}-\d{2}-\d{2}\.json$/);

  const savedPath = await download.path();
  expect(savedPath).not.toBeNull();
  const exportedText = await (await import("node:fs/promises")).readFile(savedPath!, "utf8");
  const exported = JSON.parse(exportedText) as typeof sampleSave;
  expect(exported.decorations).toEqual(sampleSave.decorations);

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Island decorations cleared" }).first())
    .toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Last change undone" }))
    .toBeVisible();
});
