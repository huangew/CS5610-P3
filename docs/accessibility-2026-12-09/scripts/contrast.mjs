/* global console, getComputedStyle */
import { chromium, out } from "./dependencies.mjs";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { start } from "./server.mjs";

const s = await start(),
  b = await chromium.launch({ channel: "msedge", headless: true });
function lum(value) {
  const a = value
    .match(/[\d.]+/g)
    .slice(0, 3)
    .map(Number)
    .map((x) => x / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
}
function ratio(a, b) {
  const v = [lum(a), lum(b)].sort((x, y) => y - x);
  return (v[0] + 0.05) / (v[1] + 0.05);
}
const results = [];
try {
  for (const width of [1280, 390]) {
    const p = await b.newPage({ viewport: { width, height: 900 } });
    await p.goto(s.base + "/analysis", { waitUntil: "networkidle" });
    const text = await p.locator("svg text").evaluateAll((nodes) =>
      nodes.map((e) => {
        let bg = "";
        for (let a = e; a; a = a.parentElement) {
          const c = getComputedStyle(a).backgroundColor;
          if (c !== "rgba(0, 0, 0, 0)" && c !== "transparent") {
            bg = c;
            break;
          }
        }
        return { text: e.textContent, foreground: getComputedStyle(e).fill, background: bg };
      }),
    );
    for (const row of text) {
      row.ratio = ratio(row.foreground, row.background);
      assert(row.ratio >= 4.5, JSON.stringify(row));
    }
    results.push({
      name: `SVG text contrast ${width}`,
      count: text.length,
      minimum: Math.min(...text.map((r) => r.ratio)),
      nodes: text,
    });
    await p.request.post(s.base + "/api/auth/register", {
      data: { email: `contrast-${width}@a11y.invalid`, password: "audit-test-password" },
    });
    await p.goto(s.base + "/papers", { waitUntil: "networkidle" });
    await p.getByRole("button", { name: "Account", exact: true }).focus();
    await p.keyboard.press("ArrowDown");
    await p.screenshot({ path: `${out}/screenshots/account-contrast-${width}.png` });
    const menu = await p
      .locator(".account-dropdown a,.account-dropdown button")
      .evaluateAll((nodes) =>
        nodes.map((e) => ({
          text: e.textContent,
          foreground: getComputedStyle(e).color,
          background: getComputedStyle(e.closest(".account-dropdown").querySelector("ul"))
            .backgroundColor,
          focusBackground: getComputedStyle(e).backgroundColor,
        })),
      );
    for (const row of menu) {
      row.ratio = ratio(
        row.foreground,
        row.focusBackground === "rgba(0, 0, 0, 0)" ? row.background : row.focusBackground,
      );
      assert(row.ratio >= 4.5, JSON.stringify(row));
    }
    results.push({ name: `Account menu text ${width}`, nodes: menu });
    await p.keyboard.press("Escape");
    const combo = p.getByRole("combobox", { name: "University", exact: true });
    await combo.fill("Harvard University");
    await p.screenshot({ path: `${out}/screenshots/autocomplete-contrast-${width}.png` });
    const options = await p
      .locator(".university-popup li,.university-popup p")
      .evaluateAll((nodes) =>
        nodes.map((e) => ({
          text: e.textContent,
          foreground: getComputedStyle(e).color,
          background:
            getComputedStyle(e).backgroundColor === "rgba(0, 0, 0, 0)"
              ? getComputedStyle(e.closest(".university-popup")).backgroundColor
              : getComputedStyle(e).backgroundColor,
        })),
      );
    for (const row of options) {
      row.ratio = ratio(row.foreground, row.background);
      assert(row.ratio >= 4.5, JSON.stringify(row));
    }
    results.push({ name: `University suggestions ${width}`, nodes: options });
    await p.close();
  }
  const palette = ["#7b2923", "#a98759", "#586f7c", "#6b7151", "#a78286", "#8b8176"].map((hex) => ({
    hex,
    background: "#fffefb",
    ratio: ratio(
      `rgb(${hex
        .slice(1)
        .match(/../g)
        .map((x) => parseInt(x, 16))
        .join(",")})`,
      "rgb(255,254,251)",
    ),
  }));
  for (const c of palette) assert(c.ratio >= 3);
  results.push({ name: "Chart category colors against paper", palette });
  await writeFile(out + "/contrast-review.json", JSON.stringify(results, null, 2));
  console.log(
    JSON.stringify(
      results.map((r) => ({
        name: r.name,
        count: r.count,
        minimum: r.minimum,
        palette: r.palette,
      })),
      null,
      2,
    ),
  );
} finally {
  await b.close();
  await s.stop();
}
