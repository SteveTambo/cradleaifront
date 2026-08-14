# Chat UI changes — close UX/UI + "Blocked" badge

Drop these files into `cradlefront/` at the matching paths (they overwrite/add
to `src/components/chat/` and add a new `src/components/blockedBadge/`).

## Files
- `src/components/chat/Chat.jsx` — modified
- `src/components/chat/chat.scss` — modified
- `src/components/blockedBadge/BlockedBadge.jsx` — new
- `src/components/blockedBadge/blockedBadge.scss` — new

## What changed

### 1. Close UX/UI (multi-device)
- Fixed a real bug: a long username had no truncation and could push the
  close (✕) button off-screen on narrow viewports. Username now ellipsizes;
  header controls no longer shrink.
- Replaced the raster `/closeicon.png` in the chat header with an inline SVG
  (crisper at any density, matches the Report/Block icon style already in
  the file).
- Added open/close animations instead of an instant mount/unmount.
- Added a guard + spinner + disabled state on the close button so a second
  tap/Escape can't double-fire the assistant-chat delete request.
- Added Escape-to-close (skipped while the Report/Block modal is open).
- Opening a chat now scrolls it into view; closing scrolls back to the top
  of the inbox — matters most on the stacked mobile/tablet layout, where the
  open chat box renders below the full conversation list rather than beside
  it.

### 2. "Blocked" badge
- New `BlockedBadge` component (small gray pill, same visual pattern as the
  existing `VerifiedBadge`/`MostSoughtBadge`), shown next to a contact's
  name in both the inbox row and the open chat header once they're blocked.
- **Confirmed against the backend** (`controllers/block.controller.js`,
  `controllers/chat.controller.js`):
  - There's no `isBlocked` field on `User` — blocking lives in a separate
    `Block` join table.
  - `GET /api/chats` already filters out any chat with a blocked user
    entirely, so a blocked contact's row disappears from the inbox on the
    *next* load regardless of what the frontend does.
  - `GET /api/blocks` returns the real blocked-users list — the frontend
    now fetches this on mount to seed the badge correctly (an earlier draft
    guessed a `receiver.isBlocked` field that doesn't exist and would never
    have fired).
  - `POST /api/blocks` (block) was already wired up correctly.
- Blocking someone no longer deletes their chat row from the list
  client-side (it used to, via `deletedChatIds`) — it now just closes the
  active conversation and marks the row with the badge for the remainder of
  the current session. This is intentionally short-lived: since the backend
  permanently excludes blocked users' chats from `/chats` afterward, the row
  won't reappear on the next full load anyway.
- Small related fix: the "⋮ → Block User" menu item now disables itself and
  reads "Already Blocked" once someone is blocked, so it can't fire a
  duplicate block request.

## Not included (flagged, not built — out of scope for "add a badge")
- No "Unblock" UI. The backend already has a working
  `DELETE /api/blocks/:blockedId`, but since blocked chats get filtered out
  of the inbox entirely, there's currently no screen in the frontend where a
  blocked contact is visible long enough to offer an unblock action from.
  Worth a small follow-up (e.g. a "Blocked users" list on the profile page)
  if you want people to be able to reverse a block without contacting
  support.
