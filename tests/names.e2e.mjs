// The teacher corrects the name of a student (Groups & students): edit, cancel, save, the student and the lists see the new name.
// Run from the project folder: python3 -m http.server 5055 -d docs &  node tests/names.e2e.mjs
import { chromium } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const BASE = "http://127.0.0.1:5055", SHOTS = process.env.SHOTS || "/tmp/shotsN";
mkdirSync(SHOTS, { recursive: true });
const mock = readFileSync(new URL("./mock-fb.js", import.meta.url), "utf8");
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
await ctx.route("**/js/fb.js*", (r) => r.fulfill({ contentType: "text/javascript", body: mock }));
const errors = [];
const page = async (url) => { const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(url + ": " + e.message)); p.on("dialog", (d) => d.accept()); await p.goto(BASE + url); return p; };
const t = await page("/teacher.html");
await t.evaluate(() => {
  localStorage.setItem("mock:auth", JSON.stringify({ "teacher@uni.ru": { uid: "T1", password: "secret1" } }));
  localStorage.setItem("mock:db", JSON.stringify({ "teachers/T1": { name: "Teacher" } }));
});
await t.reload();
await t.fill("#auth-form [name=email]", "teacher@uni.ru"); await t.fill("#auth-form [name=password]", "secret1"); await t.click("#auth-submit");
await t.waitForSelector("#tool-nav .sb-item");
await t.click('a[href="#tools/groups"]'); await t.waitForSelector("#g-name");
await t.fill("#g-name", "L2"); await t.fill("#g-code", "ling-2"); await t.click("[data-act=create-group]"); await t.waitForSelector("code:text('LING-2')");
const s = await page("/index.html");
await s.click("[data-mode=register]");
for (const [k, v] of [["name", "ivanova ana"], ["email", "ia@uni.ru"], ["password", "pass123"], ["group", "ling-2"]]) await s.fill(`[name=${k}]`, v);
await s.click("#auth-submit"); await s.waitForSelector("#me-name:has-text('ivanova ana')");

await t.bringToFront(); await t.reload(); await t.waitForSelector("[data-act=name-edit]");
await t.click("[data-act=name-edit]");
assert.equal(await t.inputValue(".name-input"), "ivanova ana");
await t.fill(".name-input", "Wrong"); await t.click("[data-act=name-cancel]");
assert.match(await t.textContent("#view"), /ivanova ana/);
await t.click("[data-act=name-edit]"); await t.fill(".name-input", "   ");
await t.click("[data-act=name-save]"); await t.waitForTimeout(300);
assert.ok(await t.$(".name-input"), "an empty name is not saved");
await t.fill(".name-input", "  Иванова   Анна Сергеевна ");
await t.screenshot({ path: `${SHOTS}/edit.png` });
await t.press(".name-input", "Enter");
await t.waitForSelector("[data-act=name-edit]");
assert.match(await t.textContent("#view"), /Иванова Анна Сергеевна/);
await t.waitForTimeout(300);
assert.equal(await t.evaluate(() => Object.entries(JSON.parse(localStorage.getItem("mock:db"))).find(([k]) => k.startsWith("users/"))[1].name), "Иванова Анна Сергеевна");
await t.screenshot({ path: `${SHOTS}/saved.png` });
await s.bringToFront(); await s.reload(); await s.waitForSelector("#me-name:has-text('Иванова Анна Сергеевна')");
await t.bringToFront(); await t.click('a[href="#tools/journal"]'); await t.waitForSelector("text=Иванова Анна Сергеевна");
assert.deepEqual(errors, []);
console.log("ALL OK");
await browser.close();
