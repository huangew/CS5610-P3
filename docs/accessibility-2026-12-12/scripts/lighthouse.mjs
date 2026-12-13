/* global process, console */
import {
  chromium,
  root,
  toolRequire,
  launch,
} from "../../accessibility-2026-12-09/scripts/dependencies.mjs";
import { mkdir, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { start } from "./server.mjs";
const reportOut = root + "/docs/accessibility-2026-12-12/lighthouse";
await mkdir(reportOut, { recursive: true });
const shots = root + "/docs/accessibility-2026-12-12/screenshots";
await mkdir(shots, { recursive: true });
const s = await start();
let chrome, browser, driver;
const { snapshot } = await import(toolRequire.resolve("lighthouse"));
const puppeteer = toolRequire("puppeteer-core");
const results = [];
try {
  chrome = await launch({
    chromePath:
      process.env.LIGHTHOUSE_CHROME_PATH ||
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    chromeFlags: ["--headless=new", "--no-first-run", "--disable-background-networking"],
  });
  browser = await chromium.connectOverCDP(`http://127.0.0.1:${chrome.port}`);
  driver = await puppeteer.connect({
    browserURL: "http://127.0.0.1:" + chrome.port,
    defaultViewport: null,
  });
  const ctx = browser.contexts()[0];
  for (const signed of [false, true]) {
    if (signed) {
      const r = await ctx.request.post(s.base + "/api/auth/register", {
        data: { email: "lighthouse@a11y.invalid", password: "audit-test-password" },
      });
      if (r.status() !== 201) throw Error("Audit account setup failed");
      const papers = await (await ctx.request.get(s.base + "/api/papers")).json();
      const r2 = await ctx.request.post(s.base + "/api/saved-papers", {
        data: { openAlexId: papers.papers[0].openAlexId },
      });
      if (!r2.ok()) throw Error("Seed save failed");
      const topics = await (await ctx.request.get(s.base + "/api/topics")).json();
      const r3 = await ctx.request.post(s.base + "/api/followed-topics", {
        data: { topicId: topics.topics[0].id },
      });
      if (!r3.ok()) throw Error("Seed follow failed");
    }
    for (const mobile of [false, true])
      for (const path of ["/my-topics", "/saved-papers"]) {
        const page = await driver.newPage();
        const size = mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 };
        await page.setViewport({ ...size, isMobile: mobile, hasTouch: mobile });
        await page.goto(s.base + path, { waitUntil: "networkidle0" });
        for (const dialog of signed ? [false] : [true, false]) {
          const selector = dialog
            ? "#login-dialog[open] input"
            : signed
              ? path === "/my-topics"
                ? ".followed-topic-entry"
                : ".saved-paper-list li"
              : ".research-index button";
          await page.waitForSelector(selector, { visible: true, timeout: 5000 });
          if (Boolean(await page.$("#login-dialog[open]")) !== dialog)
            throw Error("Unexpected dialog state");
          const key = [
            signed ? "signed-in" : "guest",
            path.slice(1),
            ...(dialog ? ["login"] : []),
            mobile ? "mobile" : "desktop",
          ].join("-");
          if (signed) await page.waitForSelector(".account-trigger", { visible: true });
          if (dialog) await page.waitForSelector("#login-dialog input:focus", { timeout: 3000 });
          if (!signed && !dialog)
            await page.waitForSelector('#main-content button[aria-controls="login-dialog"]:focus', {
              timeout: 3000,
            });
          await page.evaluate(async () => {
            await globalThis.document.fonts.ready;
          });
          await page.screenshot({ path: shots + "/" + key + ".png" });
          if (!process.argv.includes("--screenshots-only")) {
            const r = await snapshot(page, {
              flags: {
                output: ["html", "json"],
                logLevel: "error",
                onlyCategories: ["accessibility"],
                formFactor: mobile ? "mobile" : "desktop",
                screenEmulation: { ...size, mobile, deviceScaleFactor: 1, disabled: false },
              },
            });
            if (r.lhr.runtimeError) throw Error(JSON.stringify(r.lhr.runtimeError));
            await writeFile(`${reportOut}/${key}.html`, r.report[0]);
            await writeFile(`${reportOut}/${key}.json`, r.report[1]);
            const a = r.lhr.categories.accessibility;
            const failed = a.auditRefs
              .filter((ref) => r.lhr.audits[ref.id]?.score === 0)
              .map((ref) => ({ id: ref.id, title: r.lhr.audits[ref.id].title }));
            const scores = Object.fromEntries(
              Object.entries(r.lhr.categories).map(([k, v]) => [k, Math.round(v.score * 100)]),
            );
            const row = {
              key,
              path,
              dialog,
              selector,
              signedIn: signed,
              mobile,
              scores,
              failed,
              version: r.lhr.lighthouseVersion,
              fetchTime: r.lhr.fetchTime,
            };
            results.push(row);
            console.log(JSON.stringify(row));
            await writeFile(reportOut + "/summary.json", JSON.stringify(results, null, 2));
          }
          const report = await driver.newPage();
          await report.setViewport({ width: 1280, height: 900 });
          await report.goto(pathToFileURL(reportOut + "/" + key + ".html").href);
          await report.waitForSelector("#accessibility", { visible: true, timeout: 5000 });
          await report.evaluate(async () => {
            await globalThis.document.fonts.ready;
            for (const animation of globalThis.document.getAnimations())
              if (Number.isFinite(animation.effect.getComputedTiming().endTime)) animation.finish();
          });
          await report.screenshot({ path: shots + "/" + key + "-report.png" });
          await report.close();
          console.log("Captured", key);
          if (dialog) {
            await page.keyboard.press("Escape");
            await page.waitForSelector("#login-dialog[open]", { hidden: true });
          }
        }
        await page.close();
      }
  }
} finally {
  await driver?.disconnect();
  await browser?.close();
  await chrome?.kill();
  await s.stop();
}
