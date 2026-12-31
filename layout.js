import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  for (const [width, height] of [
    [1366, 768],
    [390, 844],
    [820, 1180],
  ]) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.goto("http://127.0.0.1:4173/");
    const enter = page.getByRole("link", { name: "Entrar con Discord" });
    await enter.click({ trial: true, timeout: 4000 });
    assert.ok(
      await page.locator(".serverLogo").evaluate((el) => el.naturalWidth > 0),
    );
    assert.ok(
      await page
        .locator(".welcome p")
        .evaluate((el) => el.getBoundingClientRect().right <= innerWidth),
    );
    await page.evaluate(() => document.fonts.ready);
    assert.ok(
      await page.evaluate(() => document.fonts.check("700 64px Rajdhani")),
    );
    assert.equal(
      await page
        .locator(".sky img")
        .evaluateAll((imgs) => imgs.filter((i) => i.naturalWidth > 0).length),
      4,
    );
    assert.equal(await page.getByText(/Sagrada Fam/i).count(), 0);
    if (process.env.PREVIEW)
      await page.screenshot({ path: process.env.PREVIEW + width + ".png" });
    for (const [index, name] of [
      "Emergencias",
      "Operativo policial",
      "Campamento",
      "Convoy",
    ].entries()) {
      await page.getByRole("button", { name, exact: true }).click();
      assert.equal(
        await page.locator(".sky img.selected").getAttribute("src"),
        "/assets/sbrp-" + (index + 1) + ".png",
      );
    }
    await page.reload();
    await page.getByRole("button", { name: "Reproducir fondos" }).click();
    await page.getByRole("button", { name: "Pausar fondos" }).click();
    console.log(width, "ok");
    await page.close();
  }
} finally {
  await browser.close();
}
