/* global console, window, document, getComputedStyle, innerWidth, innerHeight, localStorage, URL */
import { chromium, out, toolRequire, expect as baseExpect } from "./dependencies.mjs";
import assert from "node:assert/strict";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { start } from "./server.mjs";
const expect = baseExpect.configure({ timeout: 30000 });

await mkdir(out + "/screenshots", { recursive: true });
const source = await readFile(toolRequire.resolve("axe-core/axe.min.js"), "utf8");
const s = await start(),
  browser = await chromium.launch({ channel: "msedge", headless: true });
const results = [],
  keyboard = [],
  errors = [];
let p;
const check = async (name, fn) => {
  await fn();
  keyboard.push({ name, status: "passed" });
  console.log("KEYBOARD PASS", name);
};
const nav = (path) => p.goto(s.base + path, { waitUntil: "networkidle" });
async function tabTo(locator, max = 700) {
  for (let i = 0; i < max; i++) {
    if (await locator.evaluate((e) => e === document.activeElement).catch(() => false)) return;
    await p.keyboard.press("Tab");
  }
  throw Error("Tab cannot reach " + locator);
}
async function enter(locator) {
  await tabTo(locator);
  await p.keyboard.press("Enter");
}
async function type(locator, text) {
  await tabTo(locator);
  await p.keyboard.press("ControlOrMeta+A");
  await p.keyboard.insertText(text);
}
async function axe(name) {
  await p.waitForTimeout(150);
  await p.addScriptTag({ content: source });
  const r = await p.evaluate(async () => {
    const r = await window.axe.run(document, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"],
      },
    });
    return {
      violations: r.violations,
      incomplete: r.incomplete,
      passes: r.passes.length,
      inapplicable: r.inapplicable.length,
      version: r.testEngine.version,
    };
  });
  results.push({ name, path: new URL(p.url()).pathname, width: p.viewportSize().width, ...r });
  console.log(
    "AXE",
    name,
    r.violations.map((v) => v.id).join(",") || "0 violations",
    r.incomplete.map((v) => `${v.id}:${v.nodes.length}`).join(","),
  );
}
async function inventory(name) {
  const list = [];
  let first;
  for (let i = 0; i < 1000; i++) {
    await p.keyboard.press("Tab");
    const info = await p.evaluate(() => {
      const e = document.activeElement;
      if (e === document.body) return { body: true };
      const r = e.getBoundingClientRect(),
        style = getComputedStyle(e);
      const key =
        e.dataset.auditKey || (e.dataset.auditKey = "tab-" + Math.random().toString(36).slice(2));
      const clipped = [];
      for (let a = e.parentElement; a; a = a.parentElement) {
        const st = getComputedStyle(a),
          b = a.getBoundingClientRect();
        if (
          ["hidden", "clip", "auto", "scroll"].includes(st.overflowX) &&
          (r.right < b.left || r.left > b.right)
        )
          clipped.push(a.className);
        if (
          ["hidden", "clip", "auto", "scroll"].includes(st.overflowY) &&
          (r.bottom < b.top || r.top > b.bottom)
        )
          clipped.push(a.className);
      }
      return {
        key,
        tag: e.tagName,
        role: e.getAttribute("role"),
        name:
          e.getAttribute("aria-label") ||
          e.textContent.trim().slice(0, 90) ||
          e.getAttribute("name"),
        outline: style.outlineStyle,
        outlineWidth: style.outlineWidth,
        tabIndex: e.tabIndex,
        visible:
          r.width > 0 &&
          r.height > 0 &&
          r.right > 0 &&
          r.left < innerWidth &&
          r.bottom > 0 &&
          r.top < innerHeight,
        clipped,
      };
    });
    if (info.body) continue;
    if (info.key === first) break;
    first ??= info.key;
    list.push(info);
    assert(info.tabIndex >= 0, "Unexpected tabindex");
    assert(info.visible, `${name}: invisible focus ${JSON.stringify(info)}`);
    assert(!info.clipped.length, `${name}: clipped focus ${JSON.stringify(info)}`);
    assert(
      info.outline !== "none" && parseFloat(info.outlineWidth) > 0,
      `${name}: missing focus indication ${JSON.stringify(info)}`,
    );
    assert(i < 999, "Possible keyboard trap");
  }
  keyboard.push({
    name: `${name}: full Tab sequence`,
    status: "passed",
    focusStops: list.length,
    elements: list,
  });
  console.log("TAB PASS", name, list.length);
}
try {
  for (const width of [1280, 390]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } });
    p = await ctx.newPage();
    p.on("pageerror", (e) => errors.push(String(e)));
    for (const path of [
      "/",
      "/papers",
      "/analysis",
      "/rankings",
      "/saved-papers",
      "/my-topics",
      "/settings",
    ]) {
      await nav(path);
      if (path === "/saved-papers" || path === "/my-topics") {
        await check(`Guest login dialog and focus return ${path} ${width}`, async () => {
          const dialog = p.getByRole("dialog", { name: "Sign in", exact: true });
          await expect(dialog.getByLabel("Email", { exact: true })).toBeFocused();
          await axe(`guest login ${path} ${width}`);
          await p.keyboard.press("Escape");
          await expect(dialog).toBeHidden();
          await expect(
            p.locator("#main-content").getByRole("button", { name: "Sign in", exact: true }),
          ).toBeFocused();
        });
      }
      await axe(`guest ${path} ${width}`);
      await inventory(`guest ${path} ${width}`);
      await check(`Skip link ${path} ${width}`, async () => {
        await enter(p.getByRole("link", { name: "Skip to main content" }));
        await expect(p.locator("#main-content")).toBeFocused();
      });
    }
    await nav("/papers");
    await enter(p.getByRole("button", { name: "Login", exact: true }));
    await expect(p.getByRole("textbox", { name: "Email", exact: true })).toBeFocused();
    await axe(`login dialog ${width}`);
    await check(`Login modal focus trap and Escape ${width}`, async () => {
      for (let i = 0; i < 12; i++) {
        await p.keyboard.press(i < 6 ? "Tab" : "Shift+Tab");
        assert(
          await p.evaluate(
            () =>
              document.activeElement === document.body ||
              document.activeElement.closest("dialog")?.open,
          ),
        );
      }
      await p.screenshot({ path: `${out}/screenshots/login-focus-${width}.png` });
      await p.keyboard.press("Escape");
      await expect(p.getByRole("button", { name: "Login", exact: true })).toBeFocused();
    });
    await enter(p.getByRole("button", { name: "Login", exact: true }));
    await enter(p.getByRole("button", { name: "Create an account", exact: true }));
    await axe(`register dialog ${width}`);
    await type(
      p.getByRole("textbox", { name: "Email", exact: true }),
      `keyboard-${width}@a11y.invalid`,
    );
    await type(p.getByLabel("Password", { exact: true }), "audit-test-password");
    await enter(p.getByRole("button", { name: "Create account", exact: true }));
    await expect(p.getByRole("button", { name: "Account", exact: true })).toBeVisible();
    keyboard.push({ name: `Keyboard registration ${width}`, status: "passed" });
    await check(`Account menu arrows, Escape and focus restoration ${width}`, async () => {
      await tabTo(p.getByRole("button", { name: "Account", exact: true }));
      await p.keyboard.press("ArrowDown");
      await expect(p.locator(".account-dropdown a").first()).toBeFocused();
      await axe(`account menu ${width}`);
      await p.keyboard.press("Escape");
      await expect(p.getByRole("button", { name: "Account", exact: true })).toBeFocused();
      await p.keyboard.press("Enter");
      await enter(p.getByRole("button", { name: "Sign out", exact: true }));
      await expect(p.getByRole("button", { name: "Cancel", exact: true })).toBeFocused();
      await axe(`signout dialog ${width}`);
      await p.keyboard.press("Escape");
      await expect(p.getByRole("button", { name: "Account", exact: true })).toBeFocused();
    });
    await nav("/papers");
    await check(`Paper search, combobox, filter removal and pagination ${width}`, async () => {
      const combo = p.getByRole("combobox", { name: "University", exact: true });
      await expect(combo).toBeEnabled();
      await type(combo, "Harvard University");
      await expect(
        p.getByRole("option", { name: "Harvard University (US)", exact: true }),
      ).toBeVisible();
      await axe(`university autocomplete ${width}`);
      await p.keyboard.press("Enter");
      await expect(combo).toHaveValue("Harvard University (US)");
      await type(p.getByRole("searchbox", { name: "Paper title", exact: true }), "language");
      const sort = p.getByRole("combobox", { name: "Sort by citations", exact: true });
      await tabTo(sort);
      await p.keyboard.press("End");
      await p.keyboard.press("Tab");
      await enter(p.getByRole("button", { name: "Search", exact: true }));
      await expect(p.locator(".applied-paper-filters")).toContainText("Harvard University");
      await enter(p.getByRole("button", { name: "Remove paper title filter", exact: true }));
      await expect(
        p.getByRole("button", { name: "Remove paper title filter", exact: true }),
      ).toHaveCount(0);
      await enter(p.getByRole("button", { name: "Clear all", exact: true }));
      await expect(p.locator(".paper-list > li")).toHaveCount(20);
      await enter(
        p
          .getByRole("navigation", { name: "Paper pages" })
          .getByRole("button", { name: "Next", exact: true }),
      );
      await expect(p.getByText("Page 2", { exact: true })).toBeVisible();
      await enter(
        p
          .getByRole("navigation", { name: "Paper pages" })
          .getByRole("button", { name: "Previous", exact: true }),
      );
    });
    await check(`Paper details modal, reverse Tab and Escape ${width}`, async () => {
      const title = p.locator(".paper-title-button").first();
      await enter(title);
      await expect(p.getByRole("dialog")).toBeVisible();
      await expect(p.getByRole("button", { name: "Close", exact: true })).toBeFocused();
      await axe(`paper details dialog ${width}`);
      for (let i = 0; i < 18; i++) {
        await p.keyboard.press(i < 9 ? "Tab" : "Shift+Tab");
        assert(
          await p.evaluate(
            () =>
              document.activeElement === document.body ||
              document.activeElement.closest("dialog")?.open,
          ),
        );
      }
      await p.keyboard.press("Escape");
      await expect(title).toBeFocused();
    });
    await check(
      `Keyboard save, note/status editing and removal confirmation ${width}`,
      async () => {
        await enter(p.getByRole("button", { name: /^Save paper:/ }).first());
        await expect(
          p.getByRole("link", { name: "View saved papers", exact: true }).first(),
        ).toBeVisible();
        await enter(p.getByRole("link", { name: "View saved papers", exact: true }).first());
        await expect(p.locator(".saved-paper-entry")).toHaveCount(1);
        await axe(`saved populated ${width}`);
        await inventory(`saved populated ${width}`);
        await enter(p.locator(".saved-entry-notes summary").first());
        const status = p.getByRole("combobox", { name: "Reading status", exact: true }).last();
        await tabTo(status);
        await p.keyboard.press("ArrowDown");
        await p.keyboard.press("Tab");
        await type(
          p.getByRole("textbox", { name: "Notes", exact: true }),
          "Keyboard accessibility check.",
        );
        await enter(p.getByRole("button", { name: "Save changes", exact: true }));
        await expect(p.locator(".saved-notes-preview")).toContainText(
          "Keyboard accessibility check.",
        );
        await axe(`saved editor ${width}`);
        await enter(p.getByRole("button", { name: "Remove from saved papers", exact: true }));
        await axe(`saved removal confirmation ${width}`);
        await enter(p.getByRole("button", { name: "Keep paper", exact: true }));
      },
    );
    await nav("/my-topics");
    await axe(`topics empty ${width}`);
    await check(
      `Keyboard topic follow, notes, review, shortcuts and unfollow confirmation ${width}`,
      async () => {
        await expect(p.getByRole("button", { name: "Follow", exact: true }).first()).toBeVisible();
        await enter(p.getByRole("button", { name: "Follow", exact: true }).first());
        await expect(p.locator(".followed-topic-entry")).toHaveCount(1);
        await axe(`topics populated ${width}`);
        await inventory(`topics populated ${width}`);
        await type(
          p.getByRole("textbox", { name: /Personal note/ }).first(),
          "Keyboard topic note.",
        );
        await enter(p.getByRole("button", { name: "Save note", exact: true }));
        await enter(p.getByRole("button", { name: "Mark topic as reviewed", exact: true }));
        await enter(p.getByRole("button", { name: /^Recent papers for / }));
        await expect(p.locator("#recent-topics-heading")).toBeFocused();
        await expect(p.locator(".recent-topic-papers .paper-list")).toBeVisible();
        await axe(`topic recent papers ${width}`);
        await enter(p.getByRole("button", { name: /^Compare universities for / }));
        await expect(p.locator("#topic-universities-heading")).toBeFocused();
        const month = p.getByLabel("Publication month", { exact: true });
        await tabTo(month);
        await p.keyboard.press("ArrowUp");
        await p.keyboard.press("Tab");
        await p.keyboard.press("ArrowUp");
        await p.keyboard.press("Tab");
        await axe(`topic university comparison ${width}`);
        await enter(p.getByRole("button", { name: "Unfollow", exact: true }));
        await axe(`topic unfollow confirmation ${width}`);
        await enter(p.getByRole("button", { name: "Keep topic", exact: true }));
      },
    );
    await nav("/rankings");
    await check(`Ranking tabs arrows/Home/End, filters and comparison ${width}`, async () => {
      await tabTo(p.getByRole("tab", { name: "Papers", exact: true }));
      await p.keyboard.press("End");
      await expect(p.getByRole("tab", { name: "Topics", exact: true })).toBeFocused();
      await axe(`ranking topics ${width}`);
      await p.keyboard.press("ArrowLeft");
      await expect(p.getByRole("tab", { name: "Authors", exact: true })).toBeFocused();
      await axe(`ranking authors ${width}`);
      await p.keyboard.press("Home");
      await expect(p.getByRole("tab", { name: "Papers", exact: true })).toBeFocused();
      await p.keyboard.press("ArrowRight");
      await expect(p.getByRole("tab", { name: "Universities", exact: true })).toBeFocused();
      const country = p.getByRole("combobox", { name: "University country", exact: true });
      await tabTo(country);
      await p.keyboard.press("End");
      await p.keyboard.press("Tab");
      const field = p.getByRole("combobox", { name: "Research field", exact: true });
      await tabTo(field);
      await p.keyboard.press("ArrowDown");
      await p.keyboard.press("Tab");
      await enter(p.getByText("Compare two universities", { exact: true }));
      const combos = p.getByRole("combobox", { name: "University", exact: true });
      await expect(combos).toHaveCount(2);
      await expect(combos.first()).toBeEnabled();
      await tabTo(combos.first());
      await p.keyboard.press("ArrowDown");
      await p.keyboard.press("ArrowDown");
      await p.keyboard.press("Enter");
      await tabTo(combos.last());
      await p.keyboard.press("ArrowDown");
      await p.keyboard.press("ArrowDown");
      await p.keyboard.press("ArrowDown");
      await p.keyboard.press("Enter");
      await enter(p.getByRole("button", { name: "Compare", exact: true }));
      await expect(
        p.getByRole("region", { name: "University comparison results", exact: true }),
      ).toBeVisible();
      await axe(`ranking university comparison ${width}`);
      await tabTo(p.getByRole("region", { name: "University comparison results", exact: true }));
      await p.keyboard.press("ArrowRight");
      await p.screenshot({
        path: `${out}/screenshots/rankings-focus-${width}.png`,
        fullPage: true,
      });
    });
    await nav("/analysis");
    await check(`All analysis marks, exact readouts and data disclosure ${width}`, async () => {
      const marks = p.locator('svg [tabindex="0"]');
      const count = await marks.count();
      assert(count > 50);
      const geometry = () =>
        marks.evaluateAll((nodes) =>
          nodes.map((e) =>
            ["x", "y", "width", "height", "cx", "cy", "stroke-dashoffset"].map((n) =>
              e.getAttribute(n),
            ),
          ),
        );
      const before = await geometry();
      // Traverse every chart point using Tab and verify its exact-value readout.
      for (let i = 0; i < count; i++) {
        const mark = marks.nth(i);
        await tabTo(mark);
        await expect(
          mark
            .locator('xpath=ancestor::div[contains(@class,"analysis-chart")]')
            .locator(".chart-readout"),
        ).toHaveText(await mark.getAttribute("aria-label"));
      }
      assert.deepEqual(await geometry(), before, "Chart geometry changed on keyboard focus");
      await enter(p.locator(".figure-data summary").first());
      await expect(p.locator(".figure-data").first()).toHaveAttribute("open", "");
      await tabTo(p.locator(".figure-data .analysis-table-scroll").first());
      await p.keyboard.press("ArrowRight");
      await axe(`analysis data table ${width}`);
      await p.screenshot({
        path: `${out}/screenshots/analysis-focus-${width}.png`,
        fullPage: true,
      });
    });
    for (const path of [
      "/",
      "/papers",
      "/analysis",
      "/rankings",
      "/saved-papers",
      "/my-topics",
      "/settings",
    ]) {
      await nav(path);
      await axe(`signed-in ${path} ${width}`);
      await inventory(`signed-in ${path} ${width}`);
    }
    await check(`Keyboard sign-out and login ${width}`, async () => {
      await tabTo(p.getByRole("button", { name: "Account", exact: true }));
      await p.keyboard.press("Enter");
      await enter(p.getByRole("button", { name: "Sign out", exact: true }));
      await enter(
        p.getByRole("alertdialog").getByRole("button", { name: "Sign out", exact: true }),
      );
      await expect(p.getByRole("button", { name: "Login", exact: true })).toBeFocused();
      await enter(p.getByRole("button", { name: "Login", exact: true }));
      await p.waitForLoadState("networkidle");
      await expect(
        p.getByRole("dialog").getByRole("heading", { name: "Sign in", exact: true }),
      ).toBeVisible();
      await type(
        p.getByRole("textbox", { name: "Email", exact: true }),
        `keyboard-${width}@a11y.invalid`,
      );
      await type(p.getByLabel("Password", { exact: true }), "audit-test-password");
      await enter(p.getByRole("dialog").getByRole("button", { name: "Sign in", exact: true }));
      await expect(p.getByRole("button", { name: "Account", exact: true })).toBeVisible();
    });
    await check(`Keyboard search empty results and Analysis error retry ${width}`, async () => {
      await nav("/papers");
      await type(
        p.getByRole("searchbox", { name: "Paper title", exact: true }),
        "zzqa11yNoSuchPublicationzz",
      );
      await enter(p.getByRole("button", { name: "Search", exact: true }));
      await expect(p.getByText("No papers match these filters.", { exact: true })).toBeVisible();
      await axe(`paper empty results ${width}`);
      await enter(p.getByRole("button", { name: "Clear all", exact: true }));
      await expect(p.locator(".paper-list>li")).toHaveCount(20);
      let failed = false;
      await p.evaluate(() => localStorage.removeItem("paperpulse.analysis.v2"));
      await p.route("**/api/analysis*", async (route) => {
        if (!failed) {
          failed = true;
          await route.fulfill({
            status: 503,
            contentType: "application/json",
            body: '{"error":"Audit failure"}',
          });
        } else await route.continue();
      });
      await nav("/analysis");
      await expect(p.getByRole("button", { name: "Retry", exact: true })).toBeVisible();
      await axe(`analysis error retry ${width}`);
      await enter(p.getByRole("button", { name: "Retry", exact: true }));
      await expect(p.locator(".analysis-section").first()).toBeVisible();
      await p.unroute("**/api/analysis*");
    });
    await ctx.close();
  }
  assert.equal(errors.length, 0, errors.join("\n"));
} catch (error) {
  await p.screenshot({ path: out + "/failure.png", fullPage: true });
  await writeFile(
    out + "/failure-state.json",
    JSON.stringify(
      await p.evaluate(() => ({
        active: document.activeElement.outerHTML,
        dialogs: [...document.querySelectorAll("dialog")].map((e) => e.outerHTML),
      })),
      null,
      2,
    ),
  );
  throw error;
} finally {
  await writeFile(out + "/axe-after.json", JSON.stringify(results, null, 2));
  await writeFile(
    out + "/keyboard.json",
    JSON.stringify({ browser: browser.version(), checks: keyboard, errors }, null, 2),
  );
  await browser.close();
  await s.stop();
  console.log("Saved", results.length, "axe states,", keyboard.length, "keyboard checks");
}
