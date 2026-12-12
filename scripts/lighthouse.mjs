import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as chromeLauncher from "chrome-launcher";
import * as lighthouseModule from "lighthouse";

const lighthouse = lighthouseModule.default;

/**
 * Runs Lighthouse (mobile, throttled) against every public page and fails when
 * any category drops below 90. Start a production server first, e.g.
 *   next build && next start -p 3050
 *   LH_BASE_URL=http://localhost:3050 npm run lighthouse
 */
const BASE = process.env.LH_BASE_URL ?? "http://localhost:3050";
const PAGES = [
  "/",
  "/booths",
  "/studio",
  "/how-it-works",
  "/blog",
  "/blog/field-notes",
  "/contact",
  "/together",
];
const CATEGORIES = ["performance", "accessibility", "best-practices", "seo"];
const THRESHOLD = 90;

const outDir = "lighthouse-reports";
mkdirSync(outDir, { recursive: true });

const chrome = await chromeLauncher.launch({
  chromeFlags: ["--headless=new", "--no-sandbox", "--disable-dev-shm-usage"],
});

let failed = false;
try {
  for (const path of PAGES) {
    const url = `${BASE}${path}`;
    const result = await lighthouse(url, {
      port: chrome.port,
      output: "json",
      logLevel: "error",
      onlyCategories: CATEGORIES,
    });
    if (!result) throw new Error(`Lighthouse returned no result for ${path}`);

    const scores = {};
    for (const category of CATEGORIES) {
      scores[category] = Math.round(
        (result.lhr.categories[category]?.score ?? 0) * 100,
      );
      if (scores[category] < THRESHOLD) failed = true;
    }

    const name = path === "/" ? "home" : path.replaceAll("/", "-").slice(1);
    writeFileSync(
      join(outDir, `${name}.json`),
      JSON.stringify(result.lhr, null, 2),
    );

    const line = CATEGORIES.map((key) => `${key} ${scores[key]}`).join(" · ");
    console.log(`${path.padEnd(20)} ${line}`);
  }
} finally {
  await chrome.kill();
}

if (failed) {
  console.error(`\nLighthouse failed: every category must be >= ${THRESHOLD}.`);
  process.exitCode = 1;
} else {
  console.log(`\nAll Lighthouse categories are >= ${THRESHOLD}.`);
}
