const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { readFile } = require("node:fs/promises");
const { chromium } = require("playwright-core");
(async () => {
  const { preview } = await import("vite");
  const server = await preview({
    preview: { host: "127.0.0.1", port: 5192, strictPort: true },
  });
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  const url = "http://127.0.0.1:5192/";
  const secret = randomUUID();
  const errors = [];
  async function page() {
    const p = await browser.newPage({ viewport: { width: 375, height: 812 } });
    p.setDefaultTimeout(10000);
    p.on("pageerror", (err) => errors.push(err.message));
    p.on("console", (m) => {
      if (/Content Security Policy/i.test(m.text()))
        errors.push(m.text().slice(-135));
    });
    await p.goto(url);
    await p.waitForSelector("#vault");
    return p;
  }
  try {
    const p = await page();
    await p.evaluate(() => {
      localStorage.setItem(
        "frigo-v1",
        JSON.stringify([
          { name: "Nectarines", qty: 3, date: "", code: "", zone: "Frigo" },
        ]),
      );
      localStorage.setItem(
        "frigo-courses-v1",
        JSON.stringify([{ name: "Pistaches", done: false }]),
      );
    });
    await p.reload();
    assert(!(await p.isVisible("#restoreLabel")));
    await p.fill("#secret", secret);
    await p.fill("#repeat", secret);
    await p.click("#unlock");
    await p.waitForSelector("#home");
    const encrypted = await p.evaluate(() => JSON.stringify(localStorage));
    assert(
      !encrypted.includes("Nectarines") &&
        !encrypted.includes("Pistaches") &&
        !encrypted.includes(secret),
    );
    assert.equal(await p.textContent("#count"), "3");
    await p.locator(".step button").last().click();
    await p.waitForSelector('#count:text-is("4")');
    const [file] = await Promise.all([
      p.waitForEvent("download"),
      p.click("#backup"),
    ]);
    const data = await readFile(await file.path());
    assert(!data.includes("Nectarines"));
    await p.click("#logout");
    await p.waitForSelector("#vault");
    await p.fill("#secret", randomUUID());
    await p.click("#unlock");
    await p.waitForSelector("#vaultError:not(:empty)");
    assert(!(await p.isVisible("#home")));
    await p.fill("#secret", secret);
    await p.click("#unlock");
    await p.waitForSelector('#count:text-is("4")');
    const q = await page();
    const restore = async (buffer) => {
      await q.setInputFiles("#restore", {
        name: "backup.json",
        mimeType: "application/json",
        buffer,
      });
      await q.fill("#secret", secret);
      await q.click("#unlock");
    };
    const modified = JSON.parse(data);
    modified.data =
      (modified.data.startsWith("A") ? "B" : "A") + modified.data.slice(1);
    await restore(Buffer.from(JSON.stringify(modified)));
    await q.waitForSelector("#vaultError:not(:empty)");
    assert.equal(await q.evaluate(() => localStorage.length), 0);
    await restore(data);
    await q.waitForSelector('#count:text-is("4")');
    assert.equal(await q.textContent("#todo"), "1");
    await q.evaluate(() => {
      const now = Date.now();
      Date.now = () => now + 301000;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await q.waitForSelector("#vault");
    assert(!(await q.isVisible("#home")));
    assert.deepEqual(errors, []);
    console.log("Chiffrement, verrouillage, migration et sauvegarde testés");
  } finally {
    await browser.close();
    await server.close();
  }
})();
