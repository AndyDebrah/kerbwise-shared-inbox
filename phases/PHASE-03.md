# Phase 3 — Shared inbox interface

**Status: Complete.** The interface and local browser workflow checks pass. Selected busy-provider integration is recorded in Phase 2 and Phase 4; remaining inbound fault-injection work is tracked in Phase 2.

## Accomplished

- Added the waiting-first conversation list, customer/channel labels, unread/waiting cue, thread history, staff sender labels, reply composer, and resolve/reopen control.
- Added five-second refresh for the list and active thread, plus cleanup for both refresh timers.
- Added image-message placeholders and separate visual statuses for provider queue, delivery, read, failure, and unknown state.
- Disabled the reply composer for unsupported web chats and expired WhatsApp windows.

## Requirement alignment

- **Step 1, must-haves 3–5:** provides a readable conversation list/thread and reply/resolve interactions.
- **Step 2, staff workflow:** new inbound messages refresh into the list and provider state is not mislabeled as delivery.

## Evidence and remaining checks

- `tsc --noEmit`: passed for the current React and server code.
- Browser checks covered loading, selection, header/thread updates, All/Waiting filters, reply, provider status updates, resolve/reopen, refresh, and the web-chat reply restriction. `npm run build` also succeeds with the current dependency installation.
