# Local Testing

## Web App

```bash
cd frontend
npm ci
npm run dev
```

Open `http://localhost:3000`. This is the local web app address, not an API
base URL. Import scraped Douban JSON from the extension, demo data, or pasted
Douban HTML. Export Letterboxd, Filmarks, Goodreads, RateYourMusic, or backup
files from the browser.

The web app should explain that destination websites are not connected through
an API or backend login flow. Test copy should guide the user to download files
and upload/import them while logged into each destination site.

## Extension

1. Open Chrome or Edge.
2. Go to `chrome://extensions`.
3. Enable Developer Mode.
4. Click "Load unpacked".
5. Select the repository's `extension` folder.
6. Sign in to Douban and open a Douban movie, book, or music user page, such as
   `https://movie.douban.com/people/<id>/collect`,
   `https://book.douban.com/people/<id>/collect`, or
   `https://music.douban.com/people/<id>/collect`.
7. Click the DoubanRefugee extension icon.
8. Leave "Local web app address" as `http://localhost:3000` unless you serve the
   frontend somewhere else.
9. Set "History page safety limit" to a small number for testing, or leave it
   high for a full history scrape.
10. Click "Scrape whole history".
11. Download or copy JSON. The output should include completed and wanted
    records when both sections are visible to your browser session.
12. Import that JSON in the web app.
13. Export a transfer file, then verify the UI tells the user to upload it on
    the destination website while logged in there.

## Mobile App

```bash
cd mobile
npm ci
npm run android
```

On macOS, use `npm run ios` to launch the iOS simulator. The mobile app imports
demo records or pasted JSON and shares CSV/backup output through the OS share
sheet.

## Verification Commands

```bash
cd frontend
npm run typecheck
npm run lint
npm run test:exports
npm run build
```

```bash
cd mobile
npm run typecheck
npx expo export --platform android --output-dir dist/android
npx expo export --platform ios --output-dir dist/ios
```
