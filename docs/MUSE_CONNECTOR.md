# Cradle connector for Meta Muse

This repository includes a read-only OpenAPI connector for browsing public Cradle property listings. The Cloudflare Worker serves the filtered API at `https://cradlebeta.habixgroup.top/muse/v1` and the OpenAPI document at `https://cradlebeta.habixgroup.top/muse/openapi.json`.

## Connect Muse

In Muse, add Cradle as a custom connector and provide:

- **API URL:** `https://cradlebeta.habixgroup.top/muse/v1`
- **OpenAPI URL:** `https://cradlebeta.habixgroup.top/muse/openapi.json`
- **Authentication:** none; this connector only reads public property listings

Example prompts:

- Find two-bedroom apartments in Nairobi under KSh 80,000.
- Show available homes in Cape Town's Sea Point neighborhood.
- Find furnished properties with at least three bedrooms.

The connector can search public listings and retrieve an individual public listing. The Worker filters every result to a small set of listing fields. It excludes private listings, precise coordinates, owner IDs, contact details, account data, booking details, and payment actions. Users follow a listing URL to continue on Cradle.

## Submit to the Muse directory

Meta's [Muse Connector Platform](https://muse.ai/platform) accepts connectors for review. Directory submission is separate and requires an authorized Cradle representative to sign in, provide business and support details, and accept Meta's connector terms.
