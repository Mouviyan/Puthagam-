# PUTHAGAM private Google Drive PDF storage

The production branch now uploads digital-book PDFs into the private Drive folder configured for PUTHAGAM. Customers never receive a Drive link or folder listing. Preview requests are checked by the Netlify Edge Function and streamed inside the PUTHAGAM site.

## Required Netlify environment variables

Add these in Netlify site configuration → Environment variables. Make them available to the **Functions** scope (this includes Edge Functions). Do not put secret values in GitHub or frontend files.

- `FIREBASE_API_KEY`: the Firebase Web API key from the existing Firebase project configuration.
- `FIREBASE_PROJECT_ID`: `puthagam-fc33b`.
- `GOOGLE_CLIENT_ID`: OAuth 2.0 client ID for the Google account that owns or can edit the Drive folder.
- `GOOGLE_CLIENT_SECRET`: matching OAuth client secret.
- `GOOGLE_REFRESH_TOKEN`: refresh token for that same Google account, authorized for the Google Drive API with the Drive scope needed to create and read files in the chosen folder.
- `GOOGLE_DRIVE_FOLDER_ID`: `1iXtEOSlpyv-izbgebqYamKybqJL6SZ1V`.

Enable the Google Drive API in the Google Cloud project used by the OAuth client. The Google account authorized by the refresh token must have edit access to the folder.

## Deploy after adding variables

1. Save the environment variables in Netlify.
2. Trigger a new production deploy so the functions receive the new values.
3. Test with a small PDF using a signed-in author account.
4. Approve the submission as admin, activate preview access for a test account, and test the preview from the book detail page.

## Security model

- Drive files are not made public and no Drive folder URL is exposed to visitors.
- Upload sessions are created server-side after Firebase sign-in is verified.
- Files are tagged with the Firebase owner UID, submission ID, and file role in Drive app properties.
- The preview endpoint checks the published Firestore book, the user's active preview subscription, and the exact Drive file metadata before streaming the PDF.
- Only the preview file ID is served to a subscriber; the original file is never returned by the preview endpoint.
- The Drive OAuth refresh token remains in Netlify environment variables.

## Current scope / remaining limitation

This migration covers digital-book original PDFs and generated preview PDFs. Optional book-cover image uploads still use the existing Firebase Storage path. To avoid Firebase Storage entirely, cover-image uploads must be migrated separately or left unused. Digital-book payment and full-PDF customer delivery are not implemented by this change.
