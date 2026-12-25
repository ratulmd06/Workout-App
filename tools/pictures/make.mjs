/**
 * Draws a still picture of every movement into src/pictures, for lists and thumbnails.
 *   npx esbuild tools/pictures/render.ts --bundle --outfile=/tmp/render.js
 *   node tools/pictures/make.mjs /tmp/render.js list.json [part] [parts]
 * The list holds [movement code, main muscle] pairs. Several parts can run side by side.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("@playwright/test");

/** The position that shows a movement best, by its first word or whole code. Anything else shows the second one. */
const FRAME = JSON.parse(readFileSync(new URL("frames.json", import.meta.url), "utf8"));
const [bundle, list, part = "0", parts = "1"] = process.argv.slice(2);
/** Same as in src/ui/Picture.tsx. */
const slug = (t) => t.toLowerCase().replace(/ -(?=\d)/g, "-minus-").replace(/[^a-z0-9]+/g, "-");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage();
await page.setContent("<body></body>");
await page.addScriptTag({ path: bundle });
for (const [i, [code, muscle]] of JSON.parse(readFileSync(list, "utf8")).entries()) {
  if (i % Number(parts) !== Number(part)) continue;
  const { url, tall } = await page.evaluate(([c, m, f]) => window.picture(c, m, f, 360), [code, muscle, FRAME[code] ?? FRAME[code.split(" ")[0]] ?? 1]);
  writeFileSync(new URL(`../../src/pictures/${slug(code)}.${slug(muscle)}${tall ? ".tall" : ""}.webp`, import.meta.url), Buffer.from(url.split(",")[1], "base64"));
}
await browser.close();
