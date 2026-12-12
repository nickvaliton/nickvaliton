# nickvaliton.com

Nick Valiton's personal site: a one-page profile (resume, AI search work, LNE
preview, contact) plus a blog. Static Astro site hosted on Cloudflare Workers
(static assets). Edited by Claude through pull requests: every change gets a
preview URL, Nick approves, merge = publish. Notes and status live in nick-os
`projects/personal-website/` (CLAUDE.md, cloudflare-migration-plan.md,
blog-topics.md).

## Commands
- `npm run dev`: local dev server at http://localhost:4321 (shows drafts)
- `npm run build`: build to `dist/` (production: no drafts)
- `npm run preview`: serve the built site
- `npm run check:seo`: SEO guardrails on `dist/` (run after build; same check as CI)
- `npm run check:lighthouse`: Lighthouse CI on the home page (budgets in `lighthouserc.json`)

## Where things live
| What | Where |
| --- | --- |
| Home page copy and markup | `src/pages/index.astro` |
| `<head>` (title, meta, canonical, OG, JSON-LD, fonts, GA4) | `src/layouts/BaseLayout.astro` |
| Site settings, GA4 ID, Person/ProfilePage schema | `src/data/site.ts` |
| Nav, contact section + footer | `src/components/Nav.astro`, `src/components/Contact.astro` |
| Styles | `src/styles/global.css` (home, ported 1:1), `src/styles/blog.css` (blog, 404) |
| Blog posts | `src/content/posts/<slug>.md` -> `/blog/<slug>/` |
| Post fields (schema) | `src/content.config.ts` |
| Blog index, post template, RSS | `src/pages/blog/[...page].astro`, `src/pages/blog/[slug].astro`, `src/pages/[feed].xml.ts` |
| Images used on pages | `src/assets/` (optimized to WebP on build) |
| Files served as-is (resume PDF, old image URLs) | `public/` |
| Redirects / headers | `public/_redirects`, `public/_headers` (create when needed) |
| Pre-rebuild reference | `baseline/` (original index.html, URL list). Do not edit |

## Blog
- New post: add `src/content/posts/<slug>.md` with frontmatter `title`,
  `description` (50-160 characters), `date`, optional `seoTitle` (60 max),
  `updated`, `image` + `imageAlt`, `draft`. A bad field fails the build.
- `draft: true` posts show in `npm run dev` and on Cloudflare preview builds
  (any branch except main), never in production or CI. Use drafts for review.
- The blog index, RSS feed, RSS `<link>` and the nav "Blog" link appear only
  once at least one published (non-draft) post exists.
- `sample-post.md` is a draft that shows the template. Delete it when the first
  real post is published.
- Scope: SEO, AI search and other professional topics. Nothing personal. No
  Synapse client names or data unless Nick clears it.

## SEO rules (must follow)
1. Never change or remove a URL without adding a 301 in `public/_redirects` in
   the same PR. The URLs in `baseline/urls.json` must keep working.
2. Never add `noindex` or remove a canonical unless Nick asks.
3. Every page has exactly one H1, a unique `<title>` (60 characters or less)
   and a unique meta description (50-160 characters). The home page's long
   title and description are inherited known issues (`seo-checks.config.json`).
4. Internal links are relative with a trailing slash (`/blog/`), never
   `https://nickvaliton.com/...`.
5. When the title or role changes, update the home copy, `<title>`, meta and
   share descriptions in `index.astro`, and `person` / `profilePage` in
   `src/data/site.ts` together. The resume PDF probably needs updating too:
   ask Nick for the new file.
6. Do not add third-party scripts, fonts or embeds without Nick's approval.
7. Never edit `baseline/`.

## Design and voice
- Use the tokens and classes in `global.css` and `blog.css`. No new colors or
  fonts without Nick's OK.
- Images: `<Image>` from `astro:assets`, real alt text.
- No em dashes in copy. Plain, direct, professional.

## Analytics
- GA4 ID goes in `SITE.ga4` in `src/data/site.ts`. Empty = no tag. The tag
  loads only on the production hostname, so previews and local dev are not
  counted.

## Checks (run on every PR and on main)
- `.github/workflows/checks.yml`: SEO checks (canonicals, noindex, one H1,
  title and description length and uniqueness, schema per page type, alt text,
  broken or slashless internal links, sitemap coverage, protected URLs, and in
  PRs every URL on the target branch still serving or 301ing) and Lighthouse
  (mobile, home page: performance 90, accessibility 90, best practices and SEO
  100).

## Workflow
Branch, commit, push, open a PR. Cloudflare posts a preview URL on the PR;
CI runs the checks. Nick reviews the preview and merges; main deploys to
production in about a minute.
