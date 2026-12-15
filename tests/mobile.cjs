const { chromium } = require("playwright-core");
const assert = require("node:assert");
(async () => {
  process.env.VITE_DEMO = "true";
  const { createServer } = await import("vite");
  const server = await createServer({
    server: { host: "127.0.0.1", port: 5176, strictPort: true },
  });
  await server.listen();
  try {
    const users = ["owner", "guest", "neighbor", "outsider"].map(
      (role) => `${role}-${crypto.randomUUID()}@example.com`,
    );
    await Promise.all(
      users.slice(0, 3).map(async (email) => {
        const response = await fetch(
          "http://127.0.0.1:18765/v1/projects/demo-frigo/databases/(default)/documents/allowedEmails/" +
            encodeURIComponent(email),
          {
            method: "PATCH",
            headers: {
              Authorization: "Bearer owner",
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              fields: { enabled: { booleanValue: true } },
            }),
          },
        );
        assert(response.ok, `Could not allow a test email: ${response.status}`);
      }),
    );
    const browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    });
    try {
      async function login(i, { returning = false, allowed = true } = {}) {
        const p = await browser.newPage({
          viewport: { width: 375, height: 812 },
        });
        await p
          .context()
          .route(
            /^https?:\/\/(?!localhost[:/]|127\.0\.0\.1[:/]|apis\.google\.com\/|www\.gstatic\.com\/)/,
            (route) => route.abort(),
          );
        p.on("pageerror", (e) => console.log(e.message));

        p.setDefaultTimeout(30000);
        await p.goto("http://127.0.0.1:5176/");
        if (i === 0)
          await p.evaluate(() =>
            localStorage.setItem(
              "frigo-v1",
              JSON.stringify([
                { name: "Lait", code: "", zone: "Frigo", qty: 2, date: "" },
              ]),
            ),
          );
        const [popup] = await Promise.all([
          p.waitForEvent("popup"),
          p.click("#googleLogin"),
        ]).catch(async (error) => {
          console.log(await p.locator("body").innerText());
          throw error;
        });
        await popup.waitForURL(
          /^http:\/\/127\.0\.0\.1:9099\/emulator\/auth\/handler/,
        );
        if (returning) {
          await popup
            .locator(".js-reuse-account")
            .filter({ hasText: users[i] })
            .click();
        } else {
          await popup.click("#add-account-button button");
          await popup.fill("#email-input", users[i]);
          await popup.click("#sign-in");
        }
        const destination = allowed
          ? p.locator(returning ? "#home" : "#householdSetup")
          : p.locator("#msg").getByText(/adresse.*autorisée/i);
        await destination.waitFor().catch(async (e) => {
          console.log(await p.locator("body").innerText());
          throw e;
        });
        return p;
      }
      const a = await login(0),
        b = await login(1),
        c = await login(2);
      const outsider = await login(3, { allowed: false });
      assert.equal(await outsider.isVisible("#householdSetup"), false);
      assert.equal(await outsider.isVisible("#home"), false);
      await outsider.context().close();
      await a.click("#createHousehold");
      await a.waitForSelector("#home");
      await a.click("nav [data-appearance]");
      await a.click("#themeList [data-theme=tokyo]");
      await a.click("#sharing summary");
      await a.click("#createInvite");
      const codeField = a.locator("#inviteCode");
      await codeField.waitFor();
      await a.waitForFunction(() =>
        /^[a-f0-9]{32}$/.test(document.querySelector("#inviteCode")?.value),
      );
      const code = await codeField.inputValue();
      await b.fill("#inviteInput", code);
      await b.click("#joinHousehold button");
      await b.waitForSelector("#home");
      assert.equal(await b.getAttribute("html", "data-theme"), "famille");
      await c.fill("#inviteInput", code);
      await c.click("#joinHousehold button");
      await c
        .locator("#msg")
        .getByText(/Invitation invalide/)
        .waitFor();
      await c.click("#createHousehold");
      await c.waitForSelector("#home");
      await c.click("#add");
      await c.fill("#name", "Pommes des voisins");
      await c.click("#fields button");
      await c.waitForSelector('#list article:has-text("Pommes des voisins")');
      assert.equal(
        await a.locator('#list article:has-text("Pommes des voisins")').count(),
        0,
      );
      assert.equal(
        await b.locator('#list article:has-text("Pommes des voisins")').count(),
        0,
      );
      console.log("authentification Google, invitation et frigos séparés");
      await a.click("#migrate");
      await b.waitForSelector('article:has-text("Lait")');
      await c.reload();
      await c.waitForSelector('#list article:has-text("Pommes des voisins")');
      assert.equal(
        await c.locator('#list article:has-text("Lait")').count(),
        0,
      );
      await a.reload();
      await a.waitForSelector("#home");
      assert.equal(await a.getAttribute("html", "data-theme"), "tokyo");
      await a.waitForSelector('article:has-text("Lait")');
      assert(!(await a.isVisible("#migration")));
      console.log("migration reload ok");
      await a.click("#backupExport summary");
      const exportSecret = crypto.randomUUID();
      await a.fill("#cloudExportSecret", exportSecret);
      const [download] = await Promise.all([
        a.waitForEvent("download"),
        a.click("#cloudExport button"),
      ]);
      const { readFile } = require("node:fs/promises");
      const exported = await readFile(await download.path(), "utf8");
      const exportedRows = await b.evaluate(
        async ({ exportSecret, exported }) => {
          const { readBackup } = await import("/src/vault.js");
          return (await readBackup(exportSecret, exported))[0];
        },
        { exportSecret, exported },
      );
      assert(
        exportedRows.some(({ name, qty }) => name === "Lait" && qty === 2),
      );
      await a.click("#backupExport summary");
      const backupSecret = crypto.randomUUID();
      const encrypted = await a.evaluate(async (secret) => {
        const { openVault, currentVault } = await import("/src/vault.js");
        const data = [
          [{ name: "Poire", zone: "Frigo", qty: 3, date: "" }],
          [{ name: "Thé", done: true }],
        ];
        await (await openVault(secret, data)).initialize();
        return currentVault();
      }, backupSecret);
      async function importBackup(secret) {
        await a.setInputFiles("#cloudBackupFile", {
          name: "mon-frigo.json",
          mimeType: "application/json",
          buffer: Buffer.from(encrypted),
        });
        await a.fill("#cloudBackupSecret", secret);
        await a.click("#cloudRestore button");
      }
      await a.click("#backupImport summary");
      await importBackup("Phrase incorrecte");
      await a
        .locator("#cloudBackupStatus")
        .getByText(/Sauvegarde illisible/)
        .waitFor();
      assert.equal(await b.locator('article:has-text("Poire")').count(), 0);
      await importBackup(backupSecret);
      await a
        .locator("#cloudBackupStatus")
        .getByText(/Sauvegarde importée/)
        .waitFor();
      await b.waitForSelector('#list article:has-text("Poire") b:text-is("3")');
      await b.click("[data-tab=shopping]");
      await b.locator('#items article:has-text("Thé") .pack').waitFor();
      await b
        .locator('#items article:has-text("Thé") button:last-child')
        .click();
      await importBackup(backupSecret);
      await a
        .locator("#cloudBackupStatus")
        .getByText(/Sauvegarde importée/)
        .waitFor();
      assert.equal(
        await b.locator('#items article:has-text("Thé")').count(),
        0,
      );
      assert.equal(
        await a.evaluate(() => localStorage.getItem("mon-frigo-vault-v1")),
        encrypted,
      );
      await b.click("[data-tab=inventory]");
      await b.waitForSelector('#list article:has-text("Poire") b:text-is("3")');
      await a.click("#backupImport summary");
      await Promise.all(
        [a, b].map((p) =>
          p
            .locator('article:has-text("Lait")')
            .getByText("+", { exact: true })
            .click(),
        ),
      );
      await b.waitForSelector('article:has-text("Lait") b:text-is("4")');
      await a.waitForSelector('article:has-text("Lait") b:text-is("4")');
      await a.context().setOffline(true);
      await a
        .locator('#list article:has-text("Lait")')
        .getByText("+", { exact: true })
        .click();
      await a.waitForSelector('#msg:has-text("impossible")');
      await a.context().setOffline(false);
      await a.click("#add");
      await a.fill("#code", "12345678");
      await a.fill("#name", "Riz");
      await a.click("#fields button");
      await b.waitForSelector('article:has-text("Riz")');

      await b.click("#remove");
      await b.fill("#code", "12345678");
      b.once("dialog", (d) => d.accept());
      await b.click("#lookup");
      await a
        .locator('#list article:has-text("Riz")')
        .waitFor({ state: "detached" });
      await a.click("[data-tab=shopping]");
      await b.click("[data-tab=shopping]");
      await a.fill("#item", "Pain");
      await a.click("#buy button");
      await b.waitForSelector('#items article:has-text("Pain")');
      await c.click("[data-tab=shopping]");
      assert.equal(
        await c.locator('#items article:has-text("Pain")').count(),
        0,
      );
      await b.locator("#items article button:first-child").click();
      await a.waitForSelector(".pack");
      await Promise.all([a, b].map((p) => p.click(".pack")));
      await a.click("#fields button");
      await a.waitForSelector("#editor", { state: "hidden" });
      await b.click("#fields button");
      await b.waitForSelector('#feedback:has-text("modifié")');
      await b.click("#close");
      await a.click("[data-tab=inventory]");
      await a.waitForSelector('#list article:has-text("Pain") b:text-is("1")');
      await b.click("#logout");
      await b.waitForSelector("#googleLogin");
      assert.equal(await b.locator("#list article").count(), 0);
      await b.context().close();
      const fresh = await login(1, { returning: true });
      await fresh.waitForSelector(
        '#list article:has-text("Poire") b:text-is("3")',
      );
      await fresh.context().close();
      console.log("transactions, shopping and logout ok");
    } finally {
      await browser.close();
    }
  } finally {
    await server.close();
  }
})();
