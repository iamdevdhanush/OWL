# OWL Public Website (`D:\OWL\launch`)

Standalone, static-export-ready public website for **OWL** designed for **Cloudflare Pages** deployment. This project has zero runtime dependency on the OWL FastAPI backend, database, or operator console.

## Folder Structure

```text
launch/
├── public/
│   ├── _headers              # Cloudflare Pages security & cache headers
│   └── owl-mark.svg          # OWL emblem asset
├── src/
│   ├── app/
│   │   ├── architecture/     # /architecture/
│   │   ├── docs/             # /docs/
│   │   ├── features/         # /features/
│   │   ├── install/          # /install/
│   │   ├── globals.css       # Obsidian & Burgundy styles & animations
│   │   ├── icon.svg          # Favicon
│   │   ├── layout.tsx        # Root metadata & Google Fonts
│   │   ├── not-found.tsx     # 404.html static page
│   │   ├── page.tsx          # / Homepage
│   │   ├── robots.ts         # robots.txt (OAI-SearchBot & GPTBot configured separately)
│   │   └── sitemap.ts        # sitemap.xml
│   ├── components/
│   │   ├── LaunchInteractive.tsx
│   │   ├── OwlBrand.tsx
│   │   └── SiteChrome.tsx
│   └── lib/
│       └── site.ts           # Configurable NEXT_PUBLIC_SITE_URL & NEXT_PUBLIC_CONSOLE_URL
├── .env.example
├── next.config.ts            # output: "export", trailingSlash: true, images.unoptimized: true
├── package.json
├── package-lock.json
├── postcss.config.mjs
├── tailwind.config.ts
└── tsconfig.json
```

## Prerequisites

- **Node.js** 18+ and **npm**

## Local Development

```powershell
cd D:\OWL\launch
npm install
npm run dev
```

Open `http://localhost:3001`.

## Production Build (Static Export)

```powershell
cd D:\OWL\launch
npm run typecheck
npm run build
```

This generates the static Cloudflare Pages output directory at `D:\OWL\launch\out\`.

## Environment Variables

Copy `.env.example` to `.env.local` (or set in Cloudflare Pages → Settings → Environment variables):

- `NEXT_PUBLIC_SITE_URL` — Production URL used for canonical links, Open Graph URLs, `sitemap.xml`, and `robots.txt` (e.g. `https://your-site.pages.dev`).
- `NEXT_PUBLIC_CONSOLE_URL` — Optional URL to a hosted OWL Operator Console.

## Cloudflare Pages Deployment

1. Connect your repository in **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
2. Set **Root directory** to `launch`.
3. Set **Build command** to `npm run build`.
4. Set **Build output directory** to `out`.
5. Add `NEXT_PUBLIC_SITE_URL` in **Environment variables** and deploy.
6. **Custom Domain:** In **Pages → Custom domains → Set up a custom domain**, add your domain and update `NEXT_PUBLIC_SITE_URL` to match, then trigger a redeploy so canonical URLs and `sitemap.xml` reflect your domain.

*(Alternatively, deploy directly from CLI with Wrangler: `npx wrangler pages deploy out`.)*

## Troubleshooting & Known Limitations

- **No backend execution:** This site is purely static documentation and product showcase. Live task execution requires running the OWL backend/runner locally as documented on `/install/`.
- **Default `NEXT_PUBLIC_SITE_URL`:** If unset at build time, `metadataBase` and `sitemap.xml` fall back to `http://localhost:3001`, and `robots.txt` omits the `Sitemap:` directive until `NEXT_PUBLIC_SITE_URL` is configured.

