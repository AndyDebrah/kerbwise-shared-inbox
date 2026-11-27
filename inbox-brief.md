# Brief: a shared inbox for Kerbwise

This is a forwarded email thread. Kerbwise and everyone in it are invented for this exercise.

**About Kerbwise.** A London startup, two years old, eleven people. Independent shops (bakeries, florists, delis, gift shops) use Kerbwise to take orders, send them out with same-day couriers and talk to their customers. You are an engineer from Acloe who has just joined their team.

---

**From:** Hannah Whitlock, founder of Kerbwise
**To:** you

Hi, welcome aboard. Customers write to our shops on WhatsApp and in the chat on the shop's website. Today each shop answers from somebody's phone and loses track of who is waiting. Our pilot shop, Fern & Thistle, has four people answering about 80 messages a day. I would like one shared inbox in the browser. What I picture:

- A list of conversations, with the ones waiting for the shop on top, and a clear sign of which ones have something new.
- Open a conversation to read it, and reply from the inbox. The reply must go out on WhatsApp.
- Mark a conversation resolved. If the customer writes again, it should come back to the list.
- Everything from the old tool brought in, so nobody loses history.
- The shop wants to see who on the team replied.
- Nice to have: AI that suggests replies, assigning a conversation to someone, search, a sound when a message arrives, and the ticks WhatsApp shows when the customer has read it.
- One thing above all: a customer must never get the same message twice.

Thanks,
Hannah

---

**From:** Dele Adeyemi, customer success (he trains the shops)
**To:** you, Hannah

Some things from the people who answer. Two of them often reply to the same customer without knowing. Customers sometimes write just "Hi", and often send photos of a damaged parcel. A lot of people write at night and the shop answers in the morning. Some customers are on the website chat and the shop has no phone number for them. When staff reply, they want to be sure it really reached the customer, not just that they pressed the button.

---

**From:** Tomasz Zielinski, developer (he built the first version of the platform)
**To:** you, Hannah

Quick notes from me. WhatsApp goes through Sendlark; the notes are in `inbox-api-notes.md`, and `sendlark-server.js` is a copy that behaves like it. `conversations-sample.json` is a small, tidy sample to start with. `conversations-export.json` is the real export from the shop's old inbox tool, as it came out. Customers' phone numbers and messages are personal data, and not everyone in a shop needs to see everything. There is no sign-in for shop staff yet; use what you think is right and tell us. I am travelling this week and will not see replies until Friday.

---

## What you are building

A shared inbox, end to end: Next.js (or another React framework, if you say why), Node.js and PostgreSQL. The steps are on the challenge page. Use the Sendlark notes and `sendlark-server.js` (run it with Node; it needs no packages) for sending and receiving.
