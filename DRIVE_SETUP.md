# PUTHAGAM private Google Drive backend

Netlify remains the static website host only. The PDF backend runs separately as a Cloudflare Worker. Source: `backend/worker.js`.

## Deploy the Worker

1. Create/sign in to a Cloudflare account.
2. Install Wrangler and authenticate with `npx wrangler login`.
3. From the repository root, run `npx wrangler deploy`.
4. Copy the HTTPS Worker URL ending in `.workers.dev`.

## Add secrets

In Cloudflare → Workers & Pages → `puthagam-drive-api` → Settings → Variables and Secrets, add these as **secrets**, not plain variables:

- `FIREBASE_API_KEY` — Firebase Web API key for project `puthagam-fc33b`.
- `GOOGLE_CLIENT_ID` — Google OAuth client ID.
- `GOOGLE_CLIENT_SECRET` — matching OAuth client secret.
- `GOOGLE_REFRESH_TOKEN` — refresh token authorized for Google Drive.
- `GOOGLE_DRIVE_FOLDER_ID` — `1iXtEOSlpyv-izbgebqYamKybqJL6SZ1V`.

Enable Google Drive API in the OAuth project's Google Cloud console. The OAuth account must have edit access to the private folder. Do not enable public link sharing.

## Connect the website

Set `DRIVE_API_BASE` in `public/drive-config.js` to the Worker URL, commit it to the production branch, and let the usual static hosting deployment publish the update.

## Backend behavior

- Verifies Firebase ID tokens before uploads and previews.
- Accepts PDF uploads up to 50 MB.
- Stores original and preview PDFs in the private Drive folder with ownership and role metadata.
- Checks approved book status and active preview subscription.
- Streams only the preview PDF into PUTHAGAM; the original is never served by the preview endpoint.
- Does not expose Drive credentials or Drive file links to visitors.

## Not yet complete

The Worker has not been deployed, its secrets have not been configured, and `public/drive-config.js` still needs the Worker URL. Cover images still use Firebase Storage. Digital-book checkout and purchased full-PDF delivery are not implemented.
