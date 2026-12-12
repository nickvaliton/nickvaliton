// SEO guardrails for the built site. Runs in CI on every pull request and on main.
//
//   node scripts/seo-checks.mjs [distDir] [--base <baseDistDir>]
//
// distDir defaults to dist/. With --base (the build of the branch a PR targets),
// every page that exists on the base must still exist or 301 in this build.
// Exceptions live in seo-checks.config.json. Exit code 1 if any error.
import { appendFile, readFile, readdir } from 'node:fs/promises';
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';

const args = process.argv.slice(2);
const baseFlag = args.indexOf('--base');
const baseDist = baseFlag >= 0 ? args[baseFlag + 1] : null;
const dist = args.find((a, i) => !a.startsWith('--') && (baseFlag < 0 || i !== baseFlag + 1)) ?? 'dist';
const config = JSON.parse(await readFile('seo-checks.config.json', 'utf8'));
const SITE = config.site;

const errors = [];
const warnings = [];
const error = (check, url, msg) => errors.push({ check, url, msg });
const warn = (check, url, msg) => warnings.push({ check, url, msg });
const matchesAny = (patterns, url) => patterns.some((p) => new RegExp(p).test(url));

// ---------- Build inventory ----------
async function findPages(root) {
  const pages = new Map(); // url -> file
  if (existsSync(path.join(root, 'index.html'))) pages.set('/', path.join(root, 'index.html'));
  async function walk(dir, url) {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      if (!e.isDirectory() || e.name === '_astro' || e.name === 'images') continue;
      const sub = path.join(dir, e.name);
      if (existsSync(path.join(sub, 'index.html'))) pages.set(`${url}${e.name}/`, path.join(sub, 'index.html'));
      await walk(sub, `${url}${e.name}/`);
    }
  }
  await walk(root, '/');
  return pages;
}

function parseRedirects(text) {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .map((line) => {
      const [from, to, status = '302'] = line.split(/\s+/);
      const names = [];
      const pattern = from
        .split(/(\*|:[A-Za-z]\w*)/)
        .map((part) => {
          if (part === '*') return names.push('splat'), '(.*)';
          if (part.startsWith(':')) return names.push(part.slice(1)), '([^/]+)';
          return part.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
        })
        .join('');
      return { line, from, to, status, names, re: new RegExp(`^${pattern}$`) };
    });
}

const pages = await findPages(dist);
const redirects = existsSync(path.join(dist, '_redirects'))
  ? parseRedirects(await readFile(path.join(dist, '_redirects'), 'utf8'))
  : [];

function findRedirect(p) {
  for (const r of redirects) {
    const m = p.match(r.re);
    if (!m) continue;
    let target = r.to;
    r.names.forEach((n, i) => (target = target.replaceAll(`:${n}`, m[i + 1])));
    return { rule: r, target };
  }
  return null;
}

// Resolve a site path the way Cloudflare serves dist/: a file, a page, or a redirect.
function resolve(p, hops = 0) {
  const clean = decodeURI(p.split(/[?#]/)[0]);
  if (pages.has(clean)) return { kind: 'page', path: clean };
  const file = path.join(dist, clean);
  if (!clean.endsWith('/') && existsSync(file) && statSync(file).isFile()) return { kind: 'file', path: clean };
  const r = findRedirect(clean);
  if (r && hops < 5) {
    const next = resolve(r.target, hops + 1);
    return { kind: 'redirect', status: r.rule.status, to: r.target, final: next };
  }
  return { kind: 'missing', path: clean };
}
const resolvesOk = (res) =>
  res.kind === 'page' || res.kind === 'file' || (res.kind === 'redirect' && res.status === '301' && resolvesOk(res.final));

const toSitePath = (href) => {
  if (!href) return null;
  if (href.startsWith(SITE)) return href.slice(SITE.length) || '/';
  if (href.startsWith('/') && !href.startsWith('//')) return href;
  return null; // external, mailto:, tel:, #anchor, relative
};

// ---------- Site-wide files ----------
const robots = existsSync(path.join(dist, 'robots.txt')) ? await readFile(path.join(dist, 'robots.txt'), 'utf8') : null;
if (!robots) error('robots.txt', '/robots.txt', 'missing');
else {
  if (/^\s*Disallow:\s*\/\s*$/im.test(robots)) error('robots.txt', '/robots.txt', 'blocks the whole site (Disallow: /)');
  if (!robots.includes(`Sitemap: ${SITE}/sitemap-index.xml`)) error('robots.txt', '/robots.txt', 'missing the Sitemap line');
}
const headersFile = path.join(dist, '_headers');
if (existsSync(headersFile) && /noindex/i.test(await readFile(headersFile, 'utf8')))
  error('noindex', '_headers', 'X-Robots-Tag noindex in _headers (would deindex every page it matches)');

for (const r of redirects) {
  if (r.status !== '301') error('redirects', r.from, `status ${r.status}; use 301 for permanent moves`);
  if (r.from === r.to) error('redirects', r.from, 'redirects to itself');
  const literalTarget = r.names.length === 0 || !/:[A-Za-z]/.test(r.to);
  if (literalTarget && !resolvesOk(resolve(r.to))) error('redirects', r.from, `target ${r.to} does not exist`);
}

// ---------- Per page ----------
const titles = new Map();
const descriptions = new Map();
const sitemapUrls = new Set();
for (const f of (await readdir(dist)).filter((f) => /^sitemap-\d+\.xml$/.test(f))) {
  const xml = await readFile(path.join(dist, f), 'utf8');
  for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) sitemapUrls.add(m[1]);
}
if (sitemapUrls.size === 0) error('sitemap', '/sitemap-index.xml', 'no URLs found in sitemap-*.xml');

const linkTargets = new Map(); // site path -> first page linking to it

const allPages = [...pages.entries()];
if (existsSync(path.join(dist, '404.html'))) allPages.push(['/404', path.join(dist, '404.html')]);
else error('404', '/404', 'dist/404.html missing');

for (const [url, file] of allPages) {
  const $ = cheerio.load(await readFile(file, 'utf8'));
  const is404 = url === '/404';
  const robotsMeta = ($('meta[name="robots"]').attr('content') ?? '').toLowerCase();
  const noindex = robotsMeta.includes('noindex');

  if (noindex && !config.noindexAllowed.includes(url)) error('noindex', url, `meta robots "${robotsMeta}"`);
  if (is404 && !noindex) error('noindex', url, '404 page should be noindex');

  if (!is404) {
    const canonicals = $('link[rel="canonical"]');
    const expected = `${SITE}${url}`;
    if (canonicals.length !== 1) error('canonical', url, `${canonicals.length} canonical tags (need exactly 1)`);
    else if (canonicals.attr('href') !== expected) error('canonical', url, `canonical is ${canonicals.attr('href')}, expected ${expected}`);
    const ogUrl = $('meta[property="og:url"]').attr('content');
    if (ogUrl !== expected) error('open graph', url, `og:url is ${ogUrl ?? 'missing'}, expected ${expected}`);
    for (const prop of ['og:title', 'og:description', 'og:image'])
      if (!$(`meta[property="${prop}"]`).attr('content')) warn('open graph', url, `${prop} missing`);
    if (!noindex && !sitemapUrls.has(expected)) error('sitemap', url, 'indexable page missing from the sitemap');
  }

  const h1 = $('h1').length;
  if (h1 !== 1) error('h1', url, `${h1} H1 tags (need exactly 1)`);

  const title = $('title').first().text().trim();
  if (!title) error('title', url, 'missing <title>');
  else {
    if (title.length > config.titleMax && !config.knownIssues.longTitles.includes(url))
      error('title', url, `${title.length} characters (max ${config.titleMax}): "${title}"`);
    if (!is404) titles.set(title, [...(titles.get(title) ?? []), url]);
  }

  const desc = ($('meta[name="description"]').attr('content') ?? '').trim();
  if (!desc) {
    if (!matchesAny(config.knownIssues.missingDescriptions, url)) error('meta description', url, 'missing');
  } else {
    if ((desc.length < config.descriptionMin || desc.length > config.descriptionMax) && !config.knownIssues.descriptionLength.includes(url))
      error('meta description', url, `${desc.length} characters (need ${config.descriptionMin}-${config.descriptionMax})`);
    if (!is404) descriptions.set(desc, [...(descriptions.get(desc) ?? []), url]);
  }

  // Structured data
  const types = new Set();
  const nodes = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const data = JSON.parse($(el).text());
      for (const node of data['@graph'] ?? [data]) {
        nodes.push(node);
        for (const t of [].concat(node['@type'] ?? [])) types.add(t);
      }
    } catch (e) {
      error('structured data', url, `JSON-LD does not parse: ${e.message}`);
    }
  });
  if (!is404) {
    const needed = [...config.schema.everyPage];
    for (const rule of config.schema.rules) if (new RegExp(rule.match).test(url)) needed.push(...rule.types);
    for (const t of needed) if (!types.has(t)) error('structured data', url, `missing ${t}`);
    if (!config.schema.pageTypes.some((t) => types.has(t)))
      error('structured data', url, `no page node (one of ${config.schema.pageTypes.join(', ')})`);
    for (const [type, props] of Object.entries(config.schema.requiredProperties)) {
      for (const node of nodes.filter((n) => [].concat(n['@type']).includes(type)))
        for (const p of props) if (node[p] == null || node[p] === '') error('structured data', url, `${type} missing "${p}"`);
    }
  }

  // Images need alt text (empty alt is fine for decorative images)
  $('img:not([alt])').each((_, el) => error('images', url, `<img src="${$(el).attr('src')}"> has no alt attribute`));

  // Internal links and assets
  const refs = [];
  $('a[href]').each((_, el) => refs.push({ tag: 'a', value: $(el).attr('href') }));
  $('link[href]').each((_, el) => {
    const rel = $(el).attr('rel') ?? '';
    if (!/canonical/.test(rel)) refs.push({ tag: 'link', value: $(el).attr('href') });
  });
  $('img[src], script[src]').each((_, el) => refs.push({ tag: el.tagName, value: $(el).attr('src') }));
  $('img[srcset], source[srcset]').each((_, el) =>
    $(el)
      .attr('srcset')
      .split(',')
      .forEach((c) => refs.push({ tag: el.tagName, value: c.trim().split(/\s+/)[0] })),
  );
  for (const { tag, value } of refs) {
    const p = toSitePath(value);
    if (!p) continue;
    if (tag === 'a') {
      if (value.startsWith(SITE)) error('internal links', url, `absolute link ${value}; use the relative path`);
      const bare = p.split(/[?#]/)[0];
      if (bare !== '/' && !bare.endsWith('/') && !/\.[a-z0-9]+$/i.test(bare))
        error('internal links', url, `link ${value} has no trailing slash`);
    }
    if (!linkTargets.has(p)) linkTargets.set(p, { from: url, tag });
  }
}

for (const [p, { from, tag }] of linkTargets) {
  const res = resolve(p);
  if (!resolvesOk(res)) error('internal links', from, `broken ${tag} reference ${p}`);
  else if (res.kind === 'redirect' && tag === 'a') warn('internal links', from, `links to ${p}, which redirects to ${res.to}`);
}

// Uniqueness, with the exceptions listed in the config
const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
function checkUnique(map, label, allowedGroups) {
  for (const [value, urls] of map) {
    if (urls.length < 2) continue;
    if (allowedGroups.some((g) => sameSet([...g].sort(), [...urls].sort()))) continue;
    error(label, urls.join(' + '), `shared by ${urls.length} pages: "${value.slice(0, 80)}"`);
  }
}
checkUnique(titles, 'title', config.knownIssues.duplicateTitles);
checkUnique(descriptions, 'meta description', config.knownIssues.duplicateDescriptions);

// Known issues that have been fixed should be removed from the config
for (const g of config.knownIssues.duplicateTitles)
  if (![...titles.values()].some((urls) => sameSet([...g].sort(), [...urls].sort())))
    warn('config', g.join(' + '), 'duplicate title is fixed; remove it from knownIssues.duplicateTitles');
for (const g of config.knownIssues.duplicateDescriptions)
  if (![...descriptions.values()].some((urls) => sameSet([...g].sort(), [...urls].sort())))
    warn('config', g.join(' + '), 'duplicate description is fixed; remove it from knownIssues.duplicateDescriptions');

// ---------- URLs that must keep working ----------
const mustKeep = new Map(); // path -> reason
const baseline = JSON.parse(await readFile(config.baselineCrawl, 'utf8'));
for (const p of baseline.pages) mustKeep.set(p.path, 'live before the Astro rebuild');
if (baseDist) for (const url of (await findPages(baseDist)).keys()) if (!mustKeep.has(url)) mustKeep.set(url, 'exists on the base branch');
for (const [p, reason] of mustKeep) {
  const res = resolve(p);
  if (!resolvesOk(res))
    error('URL removed', p, `${reason}, but this build has no page and no 301 for it. Add a rule to public/_redirects.`);
}

// ---------- Report ----------
const pageCount = pages.size;
console.log(`SEO checks: ${pageCount} pages, ${redirects.length} redirect rules, ${mustKeep.size} protected URLs${baseDist ? ` (base: ${baseDist})` : ''}`);
for (const w of warnings) console.log(`  warning  [${w.check}] ${w.url}: ${w.msg}`);
for (const e of errors) console.log(`  ERROR    [${e.check}] ${e.url}: ${e.msg}`);
console.log(errors.length ? `\n${errors.length} error(s). Fix them or, with Nick's OK, list a known issue in seo-checks.config.json.` : '\nAll SEO checks passed.');

if (process.env.GITHUB_STEP_SUMMARY) {
  const esc = (s) => String(s).replaceAll('|', '\\|');
  const rows = (list) => list.map((x) => `| ${esc(x.check)} | \`${esc(x.url)}\` | ${esc(x.msg)} |`).join('\n');
  let md = `## SEO checks\n${pageCount} pages, ${redirects.length} redirect rules, ${mustKeep.size} protected URLs.\n\n`;
  md += errors.length ? `**${errors.length} error(s)**\n\n| Check | Page | Problem |\n| --- | --- | --- |\n${rows(errors)}\n\n` : '**All checks passed.**\n\n';
  if (warnings.length) md += `${warnings.length} warning(s)\n\n| Check | Page | Note |\n| --- | --- | --- |\n${rows(warnings)}\n`;
  await appendFile(process.env.GITHUB_STEP_SUMMARY, md);
}
for (const e of errors) if (process.env.GITHUB_ACTIONS) console.log(`::error title=SEO ${e.check}::${e.url}: ${e.msg}`);
process.exit(errors.length ? 1 : 0);
