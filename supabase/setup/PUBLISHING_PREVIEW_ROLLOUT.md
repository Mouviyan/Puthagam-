# PUTHAGAM publishing and sample-preview rollout

This branch adds the author submission and limited-preview workflow. It is intentionally not deployed to production.

## What the code does

1. A signed-in author submits book metadata, an optional cover, and an original/authorized PDF manuscript.
2. The Edge Function validates the Firebase ID token, file type, PDF signature, size, and page count.
3. The full manuscript is stored in the existing private `publishing-pdfs` bucket.
4. The Edge Function creates a separate PDF containing at most the first five pages and stores it in the public `publishing-previews` bucket.
5. Firestore stores the submission record. Authors can read only their own records; administrators can review all submissions.
6. Admin approval creates a digital catalogue entry. The Digital Library and book details show a sample-preview reader.
7. The complete manuscript path is not copied into the public book record.

## Required rollout order

Do not deploy only the frontend. The backend and rules must be ready first.

1. Review `supabase/setup/publishing-previews.sql` and run it once in the PUTHAGAM Supabase SQL Editor. It creates the public sample-only bucket. The existing `publishing-pdfs` bucket remains private.
2. Deploy `supabase/functions/puthagam-storage-upload/index.ts` as the existing `puthagam-storage-upload` Edge Function. Keep `verify_jwt=false` because the function itself validates the Firebase ID token against Google's signing keys. Do not remove that in-function verification.
3. Publish the updated `firestore.rules` to the PUTHAGAM Firebase project. These rules enable owner-scoped submissions and admin-only review/approval.
4. Deploy the Netlify branch preview and test with a dedicated test account and a PDF you own or have permission to submit.
5. Only after the tests pass should the branch be merged and production deployment separately approved.

## Manual test checklist

- Signed-out visitor sees a sign-in prompt and cannot submit.
- Signed-in author can submit a valid PDF and optional cover.
- Non-PDF files, empty files, and PDFs over 50 MB are rejected.
- Sample contains no more than the first five pages.
- Full manuscript is not available from a public URL.
- Author sees their own submission and sample preview.
- Another ordinary account cannot read the submission record.
- Admin sees pending submissions, can inspect the sample, and can approve/reject.
- Approval creates one Digital Library entry; repeated clicks cannot create duplicate entries.
- Public visitors can open the sample preview from the Digital Library and book detail.
- Public visitors cannot access the full manuscript.
- Check both desktop and mobile layouts.

## Scope limits

This implements manuscript submission, sample preview, and admin approval. It does not activate paid digital downloads, subscriptions, royalties, or print-on-demand orders. Those require separate purchase, entitlement, accounting, and fulfilment workflows.
