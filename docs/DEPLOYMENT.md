# Deployment

The web app is local-first, but it is not a pure static export. The Next.js app
includes local Node route handlers for optional web scraping, enrichment, and
Notion sync. Keep that server on a trusted local machine if you paste Douban
cookies or Notion tokens into the app.

## Web

Build the Next.js app:

```bash
cd frontend
npm ci
npm run build
```

Run it locally with:

```bash
npm run start
```

For development, use `npm run dev`. Static-only hosting will not support the
`/api/*` routes used by web scraping, enrichment, or Notion sync.

## Extension

Load `extension/` as an unpacked Chrome or Edge extension during testing. For a
store release, zip the folder and submit it through the browser store process.

## Mobile

Run locally with Expo:

```bash
cd mobile
npm ci
npm run android
```

For distributable Android/iOS builds, use the EAS profiles in `mobile/eas.json`.
iOS distribution still requires Apple signing credentials.
