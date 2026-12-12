// Copies the site's public files from the repo root into dist/ for Cloudflare.
// The site has no framework: index.html is the page, the rest are its assets.
// Only files with an allowed extension are copied, so repo files (CLAUDE.md,
// package.json, wrangler.jsonc, scripts/) are never published.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { extname, join } from "node:path";

const ROOT = process.cwd();
const OUT = join(ROOT, "dist");
const ALLOWED = new Set([
  ".html", ".pdf", ".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif", ".svg", ".ico",
  ".txt", ".xml", ".webmanifest",
]);
const ALWAYS = new Set(["_headers", "_redirects"]);

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT);

const copied = [];
for (const name of readdirSync(ROOT)) {
  const src = join(ROOT, name);
  if (!statSync(src).isFile()) continue;
  if (!ALLOWED.has(extname(name).toLowerCase()) && !ALWAYS.has(name)) continue;
  cpSync(src, join(OUT, name));
  copied.push(name);
}

for (const required of ["index.html", "404.html"]) {
  if (!existsSync(join(OUT, required))) {
    console.error(`build: ${required} is missing`);
    process.exit(1);
  }
}
console.log(`build: copied ${copied.length} files to dist/: ${copied.sort().join(", ")}`);
