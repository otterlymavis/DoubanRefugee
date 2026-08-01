# Privacy Model

DoubanRefugee is local-only by design.

## Defaults

- No hosted backend.
- No account.
- No Douban password storage.
- No Letterboxd, Goodreads, RateYourMusic, Filmarks, or Notion password
  storage.
- No destination-site login proxy.
- No hosted server-side scraping. Extension scraping runs in the user's browser
  tab; web-app scraping runs through local Next.js route handlers on the
  machine running the app.
- No remote database.
- No telemetry.

## Storage

- The web app stores the working library in browser `localStorage`.
- The web app keeps Douban cookies and Notion tokens in memory and sends them
  only in local request bodies when using optional web scraping or Notion sync.
- The mobile app stores the working library in device local storage.
- The extension extracts the active page or paginated Douban history pages using
  the user's existing browser session, then creates JSON for the user.
- Destination sites receive only files the user explicitly downloads and
  uploads/imports while logged in there.

## User Control

Users can clear local storage, download a backup JSON file, and re-import that
backup later. Sharing or uploading exported files is always a user action.

## Account Boundaries

The project intentionally avoids direct cross-site account sync. This reduces
credential risk and keeps the tool resilient when destination websites change
their login or import flows. Future destination helpers should run in the
browser with the user's active session and should still avoid collecting
passwords.
