# PUTHAGAM AI Manager (isolated prototype)

This is a separate Cloudflare Worker project for PUTHAGAM operations. It is intentionally isolated from the live website.

## Safety boundaries in this first version

- Read-only website availability monitoring of https://puthagam.netlify.app.
- Stores monitoring results and audit records in its own Cloudflare D1 database.
- Uses Cloudflare Workers AI only to summarise monitoring results when the owner requests a report.
- Does not connect to Firebase, change GitHub code, change Netlify settings, process orders, approve listings, issue refunds, or deploy PUTHAGAM.
- No production action is performed automatically.

## Free-tier architecture

- Cloudflare Workers: scheduled checks and API.
- Cloudflare Workers AI: cloud model, subject to the free daily allowance and model limits.
- Cloudflare D1: separate agent logs and approval-request records.
- Ollama: optional local model for development only; a laptop-based Ollama service is not a dependable cloud fallback while the laptop is off.

Cloudflare's free limits can change. Check the official pricing and limits before deployment:
- https://developers.cloudflare.com/workers/platform/limits/
- https://developers.cloudflare.com/workers-ai/platform/pricing/
- https://developers.cloudflare.com/d1/platform/pricing/

## Prerequisites

1. A Cloudflare account with Workers, Workers AI and D1 available on its Free plan.
2. Node.js and npm.
3. Wrangler CLI (installed through this project's dev dependency).

## Configure

1. Create a D1 database named `puthagam-ai` in Cloudflare.
2. Copy its database ID into `wrangler.toml`, replacing `REPLACE_WITH_D1_DATABASE_ID`.
3. Run `npm install`.
4. Run `npx wrangler d1 execute puthagam-ai --remote --file=./schema.sql`.
5. Set a long random owner token as a Worker secret:
   `npx wrangler secret put ADMIN_TOKEN`
6. Optionally set `PUBLIC_SITE_URL` as a Worker variable. The default is the existing public PUTHAGAM URL.
7. Run locally with `npm run dev`; deploy only after reviewing the configuration with the owner using `npm run deploy`.

## Dashboard

The dashboard is served from `public/index.html`. Enter the owner token when prompted. It is held in page memory only and is not saved to local storage.

## Current endpoints

- `GET /healthz`: public service health, no business data.
- `GET /api/status`: latest site checks (owner token required).
- `POST /api/check`: run one read-only availability check (owner token required).
- `POST /api/report`: summarise recent checks with Workers AI (owner token required).
- `GET /api/approvals`: list approval requests (owner token required).

## Next development stages

1. Add owner authentication hardening and notifications.
2. Add read-only Netlify deployment/log inspection.
3. Add read-only GitHub repository inspection on a dedicated branch.
4. Add read-only Firebase health/usage summaries without downloading customer records.
5. Add business workflows behind explicit permission checks and owner approvals.
6. Add code changes in a separate branch with tests and preview; never deploy to production without owner approval.

## Important

A free cloud tier is quota-limited, not unlimited. Scheduled checks are periodic, not a continuously running process. AI summaries may stop when the free daily model allowance is exhausted. Do not put API keys, Firebase service-account credentials, customer data, or passwords in source files.
