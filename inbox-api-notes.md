# Sendlark API v2 (notes from the provider)

Run the mock with `node sendlark-server.js` (Node 18 or newer, no packages). It listens on port 4100 and keeps its data in memory, so restart it to reset.

- **Step 1:** `node sendlark-server.js` is the calm system that these notes describe.
- **Step 2:** `node sendlark-server.js --real` behaves like the live provider on a busy day. In this mode a new customer message arrives about every 30 seconds.

To make a customer message arrive now (either mode), send `POST /dev/inbound` with an optional body `{ "from": "+447...", "text": "..." }`.

Every request needs the header `Authorization: Bearer sendlark-demo-key`. Without it the API answers 401. Responses are JSON.

## POST /v1/messages

Sends a message to a customer on WhatsApp. Body: `{ "to": string, "text": string, "clientRef": string (optional) }`.

- `to` is the customer's mobile number in international form, for example `+447700900123`.
- `text` can be up to 1,000 characters.
- Send the same `clientRef` again to make a repeated request safe. We keep them for 24 hours.

Answers:

- 202 `{ "id": "msg_5000", "status": "queued" }`
- 422 the request is not valid
- 429 too many requests
- 503 try again later

## GET /v1/messages/:id

Returns `{ "id", "to", "text", "status", "updatedAt" }`. The status is `queued`, `sent`, `delivered`, `read` or `failed`. A failed message also has an `error`.

## GET /v1/inbound

Messages customers have sent you. Query: `after` (the `next` from the last answer) and `limit` (at most 10).

Returns `{ "messages": [Message], "next": "in_1005" }`. Each message is delivered once.

## Message

| field | type | notes |
|---|---|---|
| id | string | `in_` and a number |
| from | string | the customer's mobile number, international form |
| type | string | `text` or `image` |
| text | string | the message |
| receivedAt | string | ISO 8601 with a time zone |

## Changes

- v2.1: A customer who last wrote more than 24 hours ago can only be sent an approved template, not free text. Templates are not available in this sandbox.
