const { chromium } = require("playwright-core");
const assert = require("node:assert");
(async () => {
  process.env.VITE_DEMO = "true";
  const { createServer } = await import("vite");
  const server = await createServer({
    server: { port: 5176, strictPort: true },
  });
  await server.listen();
  try {
    const password = crypto.randomUUID();
    const users = [];
    for (const n of [1, 2, 3]) {
      const email = crypto.randomUUID() + "@example.com";
      const r = await fetch(
        "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        },
      );
      const { localId } = await r.json();
      assert(localId);
      users.push({ email, localId });
    }
    const res = await fetch(
      "http://127.0.0.1:18765/v1/projects/demo-frigo/databases/(default)/documents/private/household",
      {
        method: "PATCH",
        headers: {
          Authorization: "Bearer owner",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fields: {
            uids: {
              arrayValue: {
                values: users
                  .slice(0, 2)
                  .map((u) => ({ stringValue: u.localId })),
              },
            },
          },
        }),
      },
    );
    assert(res.ok);
    const browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    });
    try {
      async function login(i) {
        const p = await browser.newPage({
          viewport: { width: 375, height: 812 },
        });
        p.on("pageerror", (e) => console.log(e.message));

        p.setDefaultTimeout(15000);
        await p.goto("http://localhost:5176/");
        if (i === 0)
          await p.evaluate(() =>
            localStorage.setItem(
              "frigo-v1",
              JSON.stringify([
                { name: "Lait", code: "", zone: "Frigo", qty: 2, date: "" },
              ]),
            ),
          );
        await p.fill("#email", users[i].email);
        await p.fill("#password", password);
        await p.click("#login button");
        if (i === 2) {
          await p.getByText(/Accès refusé/).waitFor();
          return;
        }
        await p.waitForSelector("#home").catch(async (e) => {
          console.log(await p.locator("body").innerText());
          throw e;
        });
        return p;
      }
      const a = await login(0),
        b = await login(1);
      await login(2);
      console.log("auth ok");
      await a.click("#migrate");
      await b.waitForSelector('article:has-text("Lait")');
      await a.reload();
      await a.waitForSelector('article:has-text("Lait")');
      assert(!(await a.isVisible("#migration")));
      console.log("migration reload ok");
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
      await a.locator("#list article").getByText("+", { exact: true }).click();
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
      await b.waitForSelector("#login");
      assert.equal(await b.locator("#list article").count(), 0);
      console.log("transactions, shopping and logout ok");
    } finally {
      await browser.close();
    }
  } finally {
    await server.close();
  }
})();
