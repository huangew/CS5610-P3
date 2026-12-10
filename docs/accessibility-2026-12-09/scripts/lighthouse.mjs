/* global process, console */
import { chromium, out, lighthouse, launch } from "./dependencies.mjs";
import { mkdir, writeFile } from "node:fs/promises";
import { start } from "./server.mjs";
const reportOut = out + "/lighthouse";
await mkdir(reportOut, { recursive: true });
const s = await start();
let chrome, browser;
const results = [];
try {
  chrome = await launch({
    chromePath:
      process.env.LIGHTHOUSE_CHROME_PATH ||
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    chromeFlags: ["--headless=new", "--no-first-run", "--disable-background-networking"],
  });
  browser = await chromium.connectOverCDP(`http://127.0.0.1:${chrome.port}`);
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
      for (const path of signed
        ? ["/saved-papers", "/my-topics", "/settings"]
        : ["/", "/papers", "/analysis", "/rankings", "/saved-papers", "/my-topics", "/settings"]) {
        const key = `${signed ? "signed-in" : "guest"}-${path.slice(1) || "home"}-${mobile ? "mobile" : "desktop"}`;
        const r = await lighthouse(s.base + path, {
          port: chrome.port,
          output: ["html", "json"],
          logLevel: "error",
          onlyCategories: ["accessibility", "performance", "best-practices", "seo"],
          disableStorageReset: true,
          formFactor: mobile ? "mobile" : "desktop",
          screenEmulation: mobile
            ? { mobile: true, width: 390, height: 844, deviceScaleFactor: 1, disabled: false }
            : { mobile: false, width: 1280, height: 900, deviceScaleFactor: 1, disabled: false },
          throttlingMethod: "simulate",
          maxWaitForLoad: 45000,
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
  }
} finally {
  await browser?.close();
  await chrome?.kill();
  await s.stop();
}
