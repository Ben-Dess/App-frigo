const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
(async () => {
  const { preview } = await import("vite");
  const server = await preview({
    preview: { host: "127.0.0.1", port: 5187, strictPort: true },
  });
  try {
    for (const webgl of [true, false]) {
      const browser = await chromium.launch({
        executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
        args: [webgl ? "--enable-unsafe-swiftshader" : "--disable-webgl"],
      });
      try {
        const p = await browser.newPage({
          viewport: { width: webgl ? 390 : 320, height: 844 },
          reducedMotion: "reduce",
        });
        const errors = [];
        p.on("pageerror", (e) => errors.push(e.message));
        p.setDefaultTimeout(12000);
        await p.goto("http://127.0.0.1:5187/?demo");
        await p.waitForSelector(webgl ? "#model canvas" : "#model img");
        assert.equal(await p.textContent("#count"), "29");
        assert.equal(await p.textContent("#urgent"), "3");
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
        await p.click("#calendar button:first-child");
        assert.equal(await p.locator("#list article").count(), 1);
        await p.click("#cook");
        assert(await p.isChecked("#rescue"));
        assert((await p.locator("#ideas .priority").count()) > 0);
        await p.locator("#ideas button:enabled").first().click();
        assert.equal(await p.textContent("#todo"), "4");
        await p.click("[data-tab=shopping]");
        await p.locator("#items article button:first-child").first().click();
        await p.click(".pack");
        await p.selectOption("#zone", "Placard");
        await p.click("#fields button");
        assert.equal(await p.locator("#items article").count(), 3);
        await p.reload();
        await p.click("#expand");
        await p.waitForSelector("#viewer[open]");
        assert.equal(await p.locator("#shelves button").count(), 6);
        if (webgl) {
          await p.click("#door");
          assert.equal(await p.textContent("#door"), "Ouvrir la porte");
          await p.click("#door");
        }
        await p.locator("#shelves button").first().click();
        assert.equal(await p.inputValue("#name"), "Tomates cerises");
        await p.fill("#qty", "5");
        await p.click("#fields button");
        assert.equal(await p.textContent("#count"), "30");
        await p.click("#filterDate");
        assert.equal(await p.locator("#list article").count(), 3);
        await p.click("[data-tab=recipes]");
        await p.check("#veggie");
        assert(!/poulet/i.test(await p.textContent("#ideas")));
        assert.equal(
          await p.evaluate(() => localStorage.getItem("frigo-v1")),
          null,
        );
        await p.reload();
        await p.waitForSelector("#home");
        assert.equal(await p.textContent("#count"), "29");
        assert.deepEqual(errors, []);
        console.log("Dashboard, mode exemple et sélection avec WebGL =", webgl);
      } finally {
        await browser.close();
      }
    }
  } finally {
    await server.close();
  }
})();
