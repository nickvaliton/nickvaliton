# nickvaliton.com

Nick Valiton's personal site: one static page (resume, AI search work, LNE
preview, contact). Hosted on Cloudflare Workers (static assets). Edited by
Claude through pull requests: every change gets a preview URL, Nick approves,
merge = publish. Moved from GitHub Pages in December 2026; notes and status in
nick-os `projects/personal-website/CLAUDE.md`.

## Commands
- `npm run build`: copy the public files from the repo root into `dist/`
- `npm run preview`: build, then serve `dist/` locally with wrangler

## Where things live
| What | Where |
| --- | --- |
| The page (copy, styles, `<head>`, JSON-LD) | `index.html` (CSS is inline in `<style>`) |
| 404 page | `404.html` (noindex) |
| Resume | `Nick_Valiton_Resume.pdf` (public; keep personal contact details minimal) |
| Images | `headshot.jpg`, `lne-preview.png` (repo root) |
| Headers / redirects (if ever needed) | `_headers`, `_redirects` (repo root) |
| Cloudflare config | `wrangler.jsonc` |

The build copies root files with a web extension (html, pdf, images, txt, xml)
into `dist/`. A new public file goes in the repo root; anything else is never
published.

## Rules
1. No em dashes in copy.
2. Keep the canonical, robots meta, OG/Twitter tags and JSON-LD in sync with
   the copy: when the title or role changes, update `<title>`, meta
   description, og/twitter tags and the `Person` JSON-LD together.
3. Never add `noindex` or remove the canonical unless Nick asks.
4. Do not add third-party scripts or embeds without Nick's approval.
5. If a URL ever changes (for example the resume filename), add a 301 in
   `_redirects` in the same PR.
6. Title or role changes usually mean the resume PDF needs updating too: ask
   Nick for the new PDF rather than editing it.

## Workflow
Branch, commit, push, open a PR. Cloudflare posts a preview URL on the PR.
Nick reviews the preview and merges; main deploys to production in about a
minute.
