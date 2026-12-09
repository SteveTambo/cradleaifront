# Next Hackathon Roadmap

## Goal

Make Cradle's existing Solana payment flows easier to trust and manage, then add optional wallet verification, deposit follow-through, reminders, and useful $HBX rewards. Keep rental listings, leases, chats, and personal information off-chain.

## Starting point

Cradle already supports Phantom and Solflare in browsers, Mobile Wallet Adapter on native Android, USDC balance display, $HBX purchases, and rental deposits paid in USDC or $HBX. Payment transactions are built and verified through the backend before the app treats them as complete.

## Recommended sequence

### Prerequisite — Define payment and status contracts

**Purpose:** Give the app and backend a consistent source of truth before building more payment UI.

- Agree on the payment statuses returned by the backend, such as `pending`, `submitted`, `confirmed`, `failed`, `refund_pending`, and `refunded`.
- Make payment intents and confirmations idempotent so retries cannot create duplicate charges or credits.
- Ensure verification checks the expected transaction signature, payer, recipient, token mint, amount, and intent.
- Define which states are final and how an uncertain RPC/network result is recovered.

**Done when:** Backend and frontend agree on status meanings, retries are safe, and tests cover duplicate confirmation and uncertain transaction outcomes.

### 1 — Payment activity, status, and receipts (MVP)

**Purpose:** Give renters and landlords a reliable view of payments they already make.

- Add a payment activity view for token purchases and rental deposits.
- Show amount, currency, purpose/listing, date, current status, and transaction signature.
- Link confirmed payments to Solana Explorer and provide the existing downloadable receipt where applicable.
- Show actionable pending, failed, and needs-attention states; allow safe status refresh/recovery without asking a user to pay twice.

**Done when:** A user can follow a payment from intent through backend-confirmed settlement, reopen its receipt, and see an Explorer link; failed or delayed confirmation never appears as a successful payment.

### 2 — Optional wallet ownership verification

**Purpose:** Let users prove that a wallet belongs to them without treating a wallet address as identity proof.

- Add a “Verify wallet” action for a signed-in Cradle account.
- Have the backend issue a short-lived, single-use challenge containing the Cradle account and intended action.
- Ask the connected wallet to sign the challenge; verify the signature server-side before attaching the address.
- Let users disconnect or replace the verified wallet, and display a narrow “wallet verified” badge.

**Done when:** Expired, replayed, wrong-account, and invalid signatures are rejected; wallet verification is optional and does not expose a user's personal data on-chain.

### 3 — Deposit follow-through and refund status

**Purpose:** Make deposit outcomes visible after the initial payment.

- Add deposit states and a timeline for paid, refund requested, refund pending, refunded, or disputed.
- Provide a clear in-app way to request a refund and let the listing owner record or initiate the response.
- For any refund transfer, verify the on-chain transaction and associate it with the original deposit.
- Keep dispute notes and rental evidence in Cradle's private backend, not on-chain.

**Important constraint:** Current payment setup sends deposits to wallets configured for the landlord's payment account. Do not promise automatic refunds or escrow until the custody, authorization, and payout model is designed and reviewed. A hackathon prototype can demonstrate tracking and a manually initiated, verified refund without holding funds.

**Done when:** Both parties can see the same deposit/refund state, the original and refund signatures are linked, and duplicate or mismatched refunds cannot be recorded as complete.

### 4 — Useful $HBX rewards

**Purpose:** Give $HBX a clear, optional utility tied to legitimate Cradle activity.

- First decide the utility and eligibility rules—for example, a capped referral reward after a booking is verified as complete.
- Keep reward amounts, caps, and eligibility server-controlled; issue rewards only from verified events.
- Add idempotency and abuse controls so retries, self-referrals, cancellations, or repeated events do not mint duplicate rewards.
- Display the reason and status for each reward in the payment activity view.
- Avoid requiring $HBX to search, list, message, or make a rental booking.

**Gate before launch:** Review token, consumer-protection, tax, and regional requirements before changing token economics or distributing rewards. Do not deploy a new token or program during the hackathon without an explicit decision and review.

**Done when:** A reward can be traced to one eligible backend event, cannot be duplicated by replay, and users can understand why it was granted and whether it is spendable.

### 5 — Payment reminders

**Purpose:** Help users act on upcoming payment dates without taking control of their wallet.

- Use booking/payment dates already held by Cradle to schedule opt-in reminders.
- Link each reminder to the relevant booking and payment screen.
- Keep reminders off-chain and let the user initiate and approve every wallet transaction.
- Include reminder preferences and prevent duplicate or stale notifications.

**Done when:** A user can opt in/out, receives at most one reminder per configured event, and no reminder triggers or signs a payment.

## Hackathon cut

Prioritize the **Prerequisite** and **Activity 1** as the end-to-end demo: pay through the existing flow, see backend-confirmed status, open the transaction on Explorer, and download a receipt. If there is time, add a small **Activity 2** wallet-signature proof as a separate optional feature. Treat Activities **3–5** as follow-on work rather than stretching the demo across unfinished flows.

## Cross-cutting acceptance and safety checks

- Never store seed phrases or private keys; never put personal rental details or chat content on-chain.
- The backend—not a client-side success screen—remains authoritative for payment verification and reward eligibility.
- Keep wallet connection optional for browsing and other core Cradle actions where feasible.
- Test browser wallets and native Android MWA, including rejection, network failure, delayed confirmation, duplicate callbacks, and account changes.
- Keep the required SOL/fee and wallet prerequisites clear to users before they approve a transaction.
- Get legal and operational review before adding escrow, custody, automatic payouts, or expanded token rewards.
