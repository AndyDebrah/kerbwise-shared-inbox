# Step 2 decisions

## What I found

- The export has 36 source conversation records with WhatsApp and web channels, 169 message rows, and mixed ISO/Unix-seconds/Unix-milliseconds timestamps. One row repeats message ID `m_6_1` verbatim inside conversation `c_6`, so there are 168 distinct source messages. Normalizing identities yields 31 channel-scoped customer keys, including five duplicate identity pairs to merge.
- Some records represent the same customer in a channel using differently formatted versions of the same UK number; web records can repeat the same email identity.
- Sendlark’s busy mode can return repeated inbound records around a cursor. A cursor alone is not a deduplication guarantee.
- The log shows that a 202 response was incorrectly saved as delivered, a failed status was not checked, separate presses sent two replies, and SQL string interpolation failed on an apostrophe after Sendlark had already accepted a send.
- The provider enforces a 24-hour customer service window and exposes asynchronous statuses. “Accepted” and “delivered” are different facts.

## What I decided and why

- Merge conversation records by `(channel, normalized phone)` for WhatsApp and `(channel, normalized email)` for web. Keep all legacy source conversation IDs and message IDs, so consolidation does not discard old history. A normalized phone is not used to merge a web identity with a WhatsApp identity.
- Make each imported/provider message ID unique in PostgreSQL and advance the inbound cursor in the same transaction as inserts. If a cursor response repeats, already inserted provider IDs are ignored. This makes a retried batch safe and prevents repeated rows.
- Skip the repeated `m_6_1` export row because it is an exact duplicate with the same source ID and content; retain the single distinct historical message. A same-ID/different-content anomaly should be flagged for review rather than silently overwritten.
- Use parameterized SQL for all values. Preserve customer text exactly; apostrophes must never become SQL syntax.
- Persist each reply with a client reference before calling Sendlark, pass that same reference to Sendlark, and retain it after an ambiguous network failure. Retrying with that reference is provider-idempotent within the provider’s documented 24-hour retention window.
- Record the 202 as `queued`; poll Sendlark’s status endpoint and show delivered/read/failed only when the provider reports those states. A queued or sent status is not proof that a customer received the message.
- Block WhatsApp free text outside the 24-hour window and block attempts to send web-chat replies through a WhatsApp-only provider. There are no templates or web-channel send API in the supplied sandbox.
- Reopen a resolved conversation on a newly inserted customer message, and order conversations waiting on the shop first.

## What I left out

- No staff accounts, authorization, shop-level access controls, or assignment. A database guard blocks a different reply key while an earlier send is still `sending` or `unknown`, but it cannot coordinate separate replies after a send is accepted. A fixed demo user meets the exercise’s allowance; the app is not safe for real customer data and cannot guarantee that two staff members will not send similar replies sequentially.
- No template management, website-chat send path, attachments beyond a visible image placeholder, search, AI suggestions, sounds, read receipts beyond provider statuses, or delivery notifications.
- No production-grade durable outbox/worker, webhook verification, retry backoff, metrics, retention policy, or audit log. The API process currently polls the provider; it is suitable for this exercise and one instance, not horizontal scaling.
- No automatic rewriting of apparent mojibake in legacy message text. Changing customer history without a trustworthy source encoding could silently alter it.

## What I would ask Kerbwise

- What is the authoritative identity rule when phone numbers are shared, recycled, or changed? Should duplicate records be merged automatically or queued for staff review?
- How should multiple shop staff coordinate before sending, and who may see customer phone numbers and message history? What is the role and shop boundary model?
- What should the customer see when a WhatsApp window is closed, and who owns approved templates?
- Can Sendlark provide delivery webhooks, idempotency retention guarantees, and a provider event ID contract? What delivery state should the business promise to staff?
- How should web chat be replied to, and what are the retention, deletion, and image-access requirements?
