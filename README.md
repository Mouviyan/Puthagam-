# PUTHAGAM — Working demonstration model

A responsive multi-page-style website for a community book-sharing service. It is intentionally a **working model**, not a production marketplace. It uses Firebase Authentication, Cloud Firestore and Firebase Storage.

## What is included
- Separate navigation/views: Home, Explore, Book details, Bag/checkout, Account, My rentals, My purchases, Wishlist, Sell a book, Help and a sample Admin overview.
- Responsive layout for mobile, tablet and desktop.
- Firebase email/password sign-up and sign-in.
- Shared Firestore catalogue with 12 starter books seeded once.
- Search, categories, sorting, book detail, rental duration and automatic weekly-price calculation.
- Add to bag, remove items, place rental and purchase requests.
- User-specific request history and favourites.
- Sell a book with optional image upload to Firebase Storage.
- Remove a user's own book listing.
- English interface, with sample Tamil book category/title.

## Intentionally simulated
- Checkout records requests but does not charge money.
- No payment gateway, live delivery partner, shipping label or automated return pickup.
- Rental return and late-fee workflow is explained but not enforced.
- Admin overview is illustrative only, **not a secured admin portal**.
- Listings publish immediately; there is no moderation queue.
- No email verification, password reset, chat, or notifications.

This is suitable for demonstrating the product idea and testing core data flows with a small group. Do not use it for real financial transactions or public marketplace operations without further engineering and security review.

## Firebase setup
Firebase project is preconfigured as `puthagam-fc33b`.
1. Firebase Console → Authentication → Sign-in method → enable Email/Password.
2. Firestore Database → create database (production mode).
3. Storage → Get started.
4. Apply the included Firestore and Storage rules.
5. The config is in `public/firebase-config.js`.

## Run locally
Install Node.js 20 or newer. In this folder run:
```bash
npm install
npx firebase login
npx firebase emulators:start --only hosting
```
Or open the folder with VS Code Live Server and serve the `public` directory. Do not open `index.html` as a `file://` URL because browser module imports need an HTTP server.

## Deploy
```bash
npx firebase deploy --only firestore:rules,storage
npx firebase deploy --only hosting
```
Firebase CLI is required for this command-line deployment. An automated GitHub deployment can be configured later.

## Security notes
The web API key is public Firebase client configuration, not a service-account secret. Never place service-account private keys in the website. Review Firestore and Storage rules before public use. The current rules allow anyone to read public book listings and only owners to manage their listings. Requests and orders are private to their owner. Admin authorization is not implemented.


## Hybrid storage model

PUTHAGAM uses local device storage for information that does not need to be authoritative or shared:
- Shopping cart and browsing filters are kept in the browser on the current device.
- The public book catalogue and public reviews are cached in IndexedDB, with a short expiry. The website can display the last saved public copy if the network is temporarily unavailable.
- The starter-book seeding check is remembered on the device after it succeeds, avoiding a repeated Firestore check on every visit.

Firebase remains the authoritative source for:
- Authentication, account profiles and admin permissions.
- Book listings and inventory quantities.
- Orders, rental requests, delivery status and reviews submitted by users.
- Seller uploads and other shared marketplace records.

The checkout transaction always checks current Firestore inventory before changing stock. Device caches are display aids only; they must never decide whether an order is accepted or whether stock is available. Clearing browser data removes local cart, preferences and cached catalogue data. Local caches are not synchronised between devices. No passwords, payment details or delivery addresses are written to the device cache.

The public catalogue cache expires after 5 minutes and the public review cache after 10 minutes. A successful online refresh replaces the cached copy. If IndexedDB is unavailable, PUTHAGAM continues using Firebase without the device cache.
