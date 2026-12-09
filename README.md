# Cradle

Cradle is a property discovery and rental app. This repository contains the React/Vite web client and a Cloudflare Worker for a read-only public-listings connector. The main Cradle API and payment service are separate services; they are not implemented here.

## What the app includes

- Search and browse rental listings, filter by location and property details, and view results on a map.
- Create and manage listings and profiles, share listings, and communicate with owners through in-app messaging.
- Reviews and ratings, onboarding, notifications, and an in-app assistant.
- Optional Solana wallet connections: Phantom and Solflare in supported browsers, and Mobile Wallet Adapter in the native Android shell.
- USDC balance display, $HBX purchases, and rental deposits paid in USDC or $HBX. Payment transactions are built and verified through the configured payment service before the client treats them as complete.
- A progressive web app shell with offline caching for static assets; authenticated/API requests are not cached by the service worker.

Wallet and payment features require a compatible wallet and external API/RPC services. Never enter or store a seed phrase in Cradle.

## Architecture

- `src/` — React single-page app, routes, UI components, API clients, and Solana wallet/payment flows.
- `worker/index.js` — Cloudflare Worker. It serves the `/muse/v1` read-only listings API and `/muse/openapi.json`, filters listing fields, and forwards requests for public listings to Cradle's API.
- `public/` — static assets, PWA manifest, offline page, and service worker.
- `capacitor.config.ts` — Capacitor app configuration for native packaging.
- `Dockerfile` and `nginx.conf` — optional container build that serves the static frontend through Nginx.

The main Cradle API and payment service are separate services and must be available when running or deploying the client.

## Local development

### Requirements

- Node.js `20.19.x` or `22.12+` (see the `engines` field in `package.json`).
- npm.

### Install and run

```sh
npm ci
npm run dev
```

Vite prints the local development URL when it starts. Local configuration must be supplied separately and must not be committed.

## Common commands

```sh
npm run dev       # Start the Vite development server
npm test          # Run the Vitest suite once
npm run lint      # Run ESLint
npm run build     # Build the frontend into dist/
npm run preview   # Preview the production build locally
```

## Deployment

The repository includes configuration for several hosting options:

- **Cloudflare Workers:** `wrangler.jsonc` configures the Worker and static assets. The Worker routes the Muse connector endpoints and serves the SPA assets.
- **Netlify:** `netlify.toml` builds with `npm run build`, publishes `dist/`, and defines SPA fallback and response headers.
- **Vercel:** `vercel.json` defines SPA routing and response headers.
- **Docker:** `Dockerfile` builds the Vite app and serves `dist/` with Nginx on port 80. `nginx.conf` proxies `/api/` to a separate service named `api` on port 8800. The backend is not part of this image, so that service must also be provided and reachable. Docker is optional for local development.

Configure the hosting provider and build environment using the deployment's approved private configuration channels. Never commit credentials or signing material.

## Android

The app has Capacitor configuration and Android-related npm scripts:

```sh
npm run cap:sync
npm run cap:android
```

These commands require the Android platform project and a configured Android SDK/Studio installation. **The `/android/` directory is ignored by Git and is not included in a clean clone.** The native Android project and its Mobile Wallet Adapter bridge therefore need to be supplied separately; the scripts alone do not make a fresh clone Android-buildable.

## Documentation

- [Muse connector setup](./docs/MUSE_CONNECTOR.md)
- [Security reporting policy](./security.md)

## Ownership

Copyright (c) Habix Groupventure Studio. All rights reserved. Cradle and this repository are the property of Habix Groupventure Studio. No license or permission to use, copy, modify, distribute, or deploy this repository is granted by making it available publicly.
