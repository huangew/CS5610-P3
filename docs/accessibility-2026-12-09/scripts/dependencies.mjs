/* global process, URL */
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
export const root = fileURLToPath(new URL("../../../", import.meta.url)).replace(/\\$/, "");
export const out = resolve(
  process.env.A11Y_OUTPUT_DIR || resolve(root, "docs/accessibility-2026-12-09"),
);
if (!process.env.A11Y_TOOL_DIR)
  throw Error("Set A11Y_TOOL_DIR to the external audit dependency directory.");
export const toolRequire = createRequire(resolve(process.env.A11Y_TOOL_DIR, "package.json"));
const pwRequire = createRequire(
  resolve(process.env.PLAYWRIGHT_MODULE_DIR || process.env.A11Y_TOOL_DIR, "package.json"),
);
export const { chromium } = pwRequire("playwright");
export const { expect } = pwRequire("playwright/test");
export const lighthouse = (await import(pathToFileURL(toolRequire.resolve("lighthouse")).href))
  .default;
export const { launch } = await import(pathToFileURL(toolRequire.resolve("chrome-launcher")).href);
