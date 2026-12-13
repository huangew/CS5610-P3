/* global console, window, document, getComputedStyle */
import { chromium, expect, out, toolRequire } from "./dependencies.mjs";
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { start } from "./server.mjs";

await mkdir(out + "/screenshots", { recursive: true });
const source = await readFile(toolRequire.resolve("axe-core/axe.min.js"), "utf8");
const s = await start(),
  b = await chromium.launch({ channel: "msedge", headless: true });
const checks = [],
  scans = [];
try {
  for (const width of [1280, 390]) {
    const p = await b.newPage({ viewport: { width, height: 900 } });
    const tabTo = async (locator) => {
      for (let i = 0; i < 700; i++) {
        if (await locator.evaluate((e) => e === document.activeElement).catch(() => false)) return;
        await p.keyboard.press("Tab");
      }
      throw Error("Unreachable control");
    };
    const axe = async (name) => {
      await p.addScriptTag({ content: source });
      const r = await p.evaluate(async () => {
        const r = await window.axe.run(document, {
          runOnly: {
            type: "tag",
            values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"],
          },
        });
        return { violations: r.violations, incomplete: r.incomplete, passes: r.passes.length };
      });
      assert.equal(r.violations.length, 0, name);
      scans.push({ name, width, ...r });
    };
    await p.request.post(s.base + "/api/auth/register", {
      data: { email: `extra-${width}@a11y.invalid`, password: "audit-test-password" },
    });
    await p.goto(s.base + "/papers", { waitUntil: "networkidle" });
    const nav = p.getByRole("navigation", { name: "Site navigation" });
    for (const name of ["Saved Papers", "My Topics"]) {
      await tabTo(nav.getByRole("link", { name, exact: true }));
    }
    const trigger = nav.getByRole("button", { name: "Account", exact: true });
    await tabTo(trigger);
    await p.keyboard.press("ArrowDown");
    const dropdown = nav.getByRole("list", { name: "Account navigation" });
    const targets = [
      dropdown.getByRole("link", { name: "Settings", exact: true }),
      dropdown.getByRole("button", { name: "Sign out", exact: true }),
    ];
    const menu = [];
    for (const target of targets) {
      if (menu.length) await p.keyboard.press("Tab");
      await expect(target).toBeFocused();
      const r = await p.evaluate(() => {
        const e = document.activeElement,
          r = e.getBoundingClientRect();
        return {
          name: e.textContent,
          left: r.left,
          right: r.right,
          top: r.top,
          bottom: r.bottom,
          inside: !!e.closest(".account-dropdown"),
        };
      });
      assert(
        r.inside && r.left >= 2 && r.right <= width - 2 && r.top >= 2 && r.bottom <= 898,
        JSON.stringify(r),
      );
      menu.push(r);
    }
    await p.keyboard.press("Shift+Tab");
    await expect(targets[0]).toBeFocused();
    await axe(`account menu after narrow layout fix ${width}`);
    await p.screenshot({ path: `${out}/screenshots/account-final-${width}.png` });
    await p.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
    await expect(dropdown).toBeHidden();
    checks.push({
      name: `Personal navigation and account menu keyboard order and bounds ${width}`,
      status: "passed",
      targets: menu,
    });
    await p.goto(s.base + "/analysis", { waitUntil: "networkidle" });
    const data = p.locator(".figure-data");
    const tables = await data.count();
    for (let i = 0; i < tables; i++) {
      const item = data.nth(i);
      await tabTo(item.locator("summary"));
      await p.keyboard.press("Space");
      assert(await item.evaluate((e) => e.open));
      await tabTo(item.locator(".analysis-table-scroll"));
      await p.keyboard.press("ArrowRight");
      assert((await item.locator("table tbody tr").count()) > 0);
      await p.keyboard.press("Shift+Tab");
      await p.keyboard.press("Enter");
      assert(!(await item.evaluate((e) => e.open)));
    }
    await axe(`all analysis data disclosures exercised ${width}`);
    checks.push({
      name: `All ${tables} data tables open, scroll and close by keyboard ${width}`,
      status: "passed",
      tables,
    });
    await p.goto(s.base + "/rankings", { waitUntil: "networkidle" });
    await tabTo(p.getByRole("tab", { name: "Papers", exact: true }));
    await p.keyboard.press("End");
    const scroll = p.locator(".ranking-table-scroll");
    await tabTo(scroll);
    for (let i = 0; i < 15; i++) await p.keyboard.press("ArrowRight");
    await p.waitForTimeout(250);
    const metrics = await scroll.evaluate((e) => ({
      left: e.scrollLeft,
      width: e.clientWidth,
      total: e.scrollWidth,
      colors: [
        ...new Set([...e.querySelectorAll("th,td,a")].map((e) => getComputedStyle(e).color)),
      ],
      paper: getComputedStyle(document.documentElement).getPropertyValue("--paper"),
    }));
    if (width === 390) assert(metrics.left > 0, "Ranking table did not scroll with arrow keys");
    await axe(`ranking table scrolled into view ${width}`);
    await p.screenshot({ path: `${out}/screenshots/ranking-table-scroll-${width}.png` });
    checks.push({
      name: `Ranking table scroll and visible text styles ${width}`,
      status: "passed",
      ...metrics,
    });
    await p.close();
  }
  await writeFile(out + "/keyboard-additional.json", JSON.stringify(checks, null, 2));
  await writeFile(out + "/axe-additional.json", JSON.stringify(scans, null, 2));
  console.log(
    JSON.stringify({
      additionalKeyboardChecks: checks.length,
      additionalAxeStates: scans.length,
      violations: scans.reduce((n, r) => n + r.violations.length, 0),
    }),
  );
} finally {
  await b.close();
  await s.stop();
}
