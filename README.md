# PUTHAGAM

PUTHAGAM is a responsive, app-style book marketplace prototype. The production web application is deployed from the `production` branch. Mobile and desktop share Firebase Authentication and Cloud Firestore data while using responsive layouts and mobile-specific navigation.

## Current application features

- Home, Buy, Rent, Explore, Book details, Cart, Account and Digital Library.
- Mobile navigation: Home, Buy, Rent, Explore and Account.
- Responsive mobile, tablet and desktop layouts.
- Firebase email/password registration, sign-in, sign-out and password reset.
- Shared public book catalogue, search, categories, favourites and reader reviews.
- Physical book sale and rental listings, with administrator review for listings.
- Rental duration and return-date selection.
- Customer purchase and rental history with a status timeline.
- Administrator shipment status updates and location notes.
- Customer cancellation before dispatch, with one-time inventory restoration.
- Digital publishing submissions from one PDF, automatic page counting, first-10-page preview generation and administrator approval.
- Private Supabase Storage for original and preview PDFs; previews are opened inside PUTHAGAM using temporary signed URLs.
- Administrator activation of three-month preview access.
- Admin workspace for listings, rental approvals, purchase/rental tracking, reviews and digital publishing approvals.
- Owner controls for administrator access.
- Local settings for theme, text size, spacing, reduced motion and language.
- About page with founders and technology acknowledgements.
- Intro animation and a web-app manifest.

## Features not yet connected

These are not represented as working payment or delivery services:

- Online payment gateway and automated refunds.
- Digital-book purchase and full-file delivery after payment.
- Paid subscription checkout.
- Digital soft-copy rental checkout and timed access.
- Live courier integration, shipping labels and automatic pickup scheduling.
- Push notifications; current order notifications are in-app only.
- Native Android/iOS applications and offline service-worker support.

Cash on delivery is the only enabled checkout option in the current physical-order flow. Digital checkout is intentionally blocked until a payment provider and secure entitlement delivery are integrated.

## Architecture

- Frontend: HTML, CSS and JavaScript ES modules in `public/`.
- Authentication and application data: Firebase Authentication and Cloud Firestore.
- PDF originals and generated previews: private Supabase Storage bucket `publishing-pdfs`.
- Public book cover images: Supabase Storage bucket `book-covers`.
- Hosting: Netlify production deployment (confirm the deployment status in Netlify after each branch update).

The Firebase browser configuration and Supabase publishable key are client-side configuration values. Never add Firebase service-account credentials, Supabase secret/service-role keys, or other private credentials to the frontend.

## Repository branches

- `production`: active application updates.
- `main`: keep separate; do not merge or update it as part of routine production work.

## Deployment notes

A GitHub commit does not by itself prove that the live site or Firebase rules have been deployed. Confirm the Netlify production deploy and separately publish Firestore rules when rules change.

Before using PUTHAGAM for real public transactions, complete payment-provider integration, delivery operations, security review, data recovery planning and end-to-end testing with test accounts.
