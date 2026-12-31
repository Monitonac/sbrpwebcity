import { chromium } from "playwright-core";
import assert from "node:assert/strict";
delete process.env.DISCORD_ID;
delete process.env.DISCORD_SECRET;
process.env.BROWSER_TEST = "1";
import { provision } from "../server/catalogue.js";
import { run } from "../server/core.js";
import { permissions, guildRoles } from "../server/roles.js";
const { server, db } = await import("../local.js");
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
  });
  page.setDefaultTimeout(5000);
  page.on("pageerror", console.error);
  page.on("response", async (r) => {
    if (r.status() >= 400 && r.status() !== 503)
      console.error(r.status(), await r.text());
  });
  await page.goto("http://127.0.0.1:4174");
  await page.locator(".serverLogo").waitFor();
  assert.ok(
    await page.locator(".serverLogo").evaluate((el) => el.naturalWidth > 0),
  );
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await click("Local A");
  await page.getByText("Elige tu personaje").waitFor();
  async function createCharacter(tab, slot, name, file) {
    await tab.getByRole("button", { name: "Crear personaje " + slot }).click();
    assert.equal(
      await tab.locator("[name=teléfono],[name=dirección]").count(),
      0,
    );
    await tab.locator("[name=nombre]").fill(name);
    await tab.locator("[name=nacimiento]").fill("2001-02-01");
    await tab.locator("[name=nacionalidad]").fill("Española");
    await tab
      .getByRole("button", { name: "Guardar personaje " + slot })
      .click();
    assert.ok(await tab.locator(".identityForm").isVisible());
    await tab.locator("input[type=file]").setInputFiles(file);
    await tab.locator(".imagePicker img").waitFor();
    if (process.env.CARDS && slot === 2)
      await tab.screenshot({ path: process.env.CARDS + "alta.png" });
    await tab
      .getByRole("button", { name: "Guardar personaje " + slot })
      .click();
    await tab.locator(".slot" + slot + " .person").waitFor();
    await tab
      .locator(".slot" + slot + " .portrait")
      .evaluate((el) => el.decode());
  }
  let simulated = 0,
    op;
  await page.route("**/api/city", async (route) => {
    const req = route.request();
    if (
      req.method() === "POST" &&
      req.postDataJSON().action === "Inicio/new" &&
      simulated < 2
    ) {
      simulated++;
      if (simulated === 1) {
        op = req.postDataJSON().op;
        return route.fulfill({
          status: 503,
          json: { error: "Prueba temporal", retryAfter: 1 },
        });
      }
      assert.equal(req.postDataJSON().op, op);
    }
    return route.continue();
  });
  await createCharacter(page, 2, "Marc Vidal", "public/assets/sbrp-2.png");
  assert.equal(simulated, 2);
  await createCharacter(page, 1, "Alba Roca", "public/assets/sbrp-1.png");
  await page.reload();
  await page.locator(".slot2 .person").waitFor();
  assert.equal(
    await page
      .locator(".slot1 h2")
      .innerText()
      .then((s) => s.toLowerCase()),
    "alba roca",
  );
  assert.equal(
    await page
      .locator(".slot2 h2")
      .innerText()
      .then((s) => s.toLowerCase()),
    "marc vidal",
  );
  const urls = await page
    .locator(".portrait")
    .evaluateAll((imgs) => imgs.map((img) => img.src));
  assert.notEqual(urls[0], urls[1]);
  if (process.env.CARDS) {
    await page.screenshot({ path: process.env.CARDS + "personajes.png" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: process.env.CARDS + "personajes-movil.png" });
    await page.setViewportSize({ width: 1366, height: 768 });
  }
  await page.locator(".slot2 .person").click();
  await page.locator(".desktop").waitFor();
  await page.locator("output").waitFor({ state: "hidden", timeout: 7000 });
  if (process.env.SCREENSHOT)
    await page.screenshot({ path: process.env.SCREENSHOT });
  await click("Banco");
  await page.getByText("Sin emitir").waitFor();
  assert.equal(await page.getByText("Transferir desde #2").count(), 1);
  await click("Minimizar");
  await page.locator("footer [title=Banco]").click();
  await click("Cerrar");
  await click("Perfil");
  assert.ok(await page.locator(".dni").isVisible());
  await page.setViewportSize({ width: 768, height: 1024 });
  await click("Cerrar");
  await click("Telegram");
  await click("Crear cuenta");
  await page.locator("[name=usuario]").fill("vidal");
  await page.locator("[name=contraseña]").fill("prueba-temporal");
  await click("Confirmar");
  await click("Publicar como @vidal");
  await page.locator("form").waitFor();
  const recipient = await browser.newPage();
  await recipient.goto("http://127.0.0.1:4174");
  await recipient.getByText("Local B").click();
  await createCharacter(recipient, 1, "Destinatario", "public/sbrp.png");
  assert.equal((await recipient.request.get(urls[0])).status(), 400);
  await recipient.locator(".person").click();
  await recipient.locator(".desktop").getByText("Telegram").click();
  await page.locator("[name=título]").fill("Novedades");
  await page.locator("[name=descripción]").fill("Comprobación de imagen");
  await page
    .locator("input[type=file]")
    .setInputFiles("public/assets/sbrp-1.png");
  await page.locator(".imagePicker img").waitFor();
  await click("Confirmar");
  await recipient
    .getByText("Comprobación de imagen")
    .first()
    .waitFor({ timeout: 30000 });
  await recipient
    .locator(".Telegram .photo")
    .first()
    .evaluate((img) => img.decode());
  console.log("Telegram OK");
  await recipient.close();
  await provision(db);
  await page.unroute("**/api/city");
  await page.route("**/api/city", async (route) => {
    const dto = await run(
      db,
      { uid: "Local A", ...permissions(Object.keys(guildRoles)) },
      route.request().postDataJSON(),
    );
    await route.fulfill({ json: { ...dto, local: true } });
  });
  await page.setViewportSize({ width: 1366, height: 850 });
  await page.reload();
  await page.locator(".slot2 .person").click();
  await page.locator(".desktop").waitFor();
  const shot = async (n) => {
    if (process.env.CARDS)
      await page.screenshot({
        path: process.env.CARDS + n + ".png",
        animations: "disabled",
      });
  };
  await shot("escritorio-v2");
  await click("PDA");
  await shot("pda");
  await page
    .getByText(/Código penal/)
    .first()
    .click();
  await click("Aplicar a multa");
  await page.locator(".policeForm").waitFor();
  await shot("multa");
  assert.ok(
    Number(await page.locator(".policeForm [name=importe]").inputValue()) > 0,
  );
  await page.locator(".overlay .close").click();
  await click("Cerrar");
  for (const app of ["Justicia", "Concesionario", "Gobierno", "Tesorería"]) {
    await click(app);
    if (app === "Concesionario")
      await page
        .locator(".Concesionario img.photo")
        .first()
        .evaluate((img) => img.decode());
    await shot(app);
    await click("Cerrar");
  }
  console.log("Escritorio, perfil, banco, tablet y servicios OK");
} finally {
  await browser.close();
  server.close();
  process.exitCode ??= 0;
  setTimeout(() => process.exit(process.exitCode), 100).unref();
}
