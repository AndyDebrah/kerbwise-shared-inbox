# Pull request to review: reply and resolve

This is a pull request from Kwesi, a newer engineer on the team, on the shared inbox. Review it as you would on a client project. The repository is not included; the changed files are below.

---

**Title:** Add replying and resolving to the inbox

**Description:**

Staff can now reply to a customer from the inbox and the reply goes out on WhatsApp. I added a Resolve link and a poller that pulls in new customer messages every 5 seconds. I used the database directly because it is faster than adding an ORM. Tested with a few messages on my laptop and it works fine.

**Files changed:** `db/migrations/004_replies.sql`, `app/api/conversations/[id]/reply/route.ts`, `app/api/conversations/[id]/resolve/route.ts`, `lib/poller.ts`, `app/inbox/Thread.tsx`, `app/api/conversations/[id]/reply/route.test.ts`

---

## db/migrations/004_replies.sql

```sql
ALTER TABLE messages ADD COLUMN delivered boolean DEFAULT false;
ALTER TABLE conversations DROP COLUMN last_customer_message_at;
ALTER TABLE conversations ADD COLUMN unread integer DEFAULT 0;
```

## app/api/conversations/[id]/reply/route.ts

```ts
import { pool } from '@/lib/db'

const SENDLARK = 'http://localhost:4100'

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const { text, userId } = await req.json()
  console.log('reply', params.id, text)

  const conv = (await pool.query(`SELECT * FROM conversations WHERE id = ${params.id}`)).rows[0]

  const res = await fetch(`${SENDLARK}/v1/messages`, {
    method: 'POST',
    headers: { Authorization: 'Bearer sendlark-demo-key', 'Content-Type': 'application/json' },
    body: JSON.stringify({ to: conv.phone, text }),
  })
  const sent = await res.json()

  await pool.query(
    `INSERT INTO messages (conversation_id, sender, body, delivered, provider_id) VALUES (${params.id}, '${userId}', '${text}', true, '${sent.id}')`
  )
  await pool.query(`UPDATE conversations SET resolved = false, unread = 0 WHERE id = ${params.id}`)

  return Response.json({ ok: true })
}
```

## app/api/conversations/[id]/resolve/route.ts

```ts
import { pool } from '@/lib/db'

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  await pool.query(`UPDATE conversations SET resolved = true WHERE id = ${params.id}`)
  return Response.redirect('/inbox')
}
```

## lib/poller.ts

```ts
import { pool } from './db'

let after = ''

setInterval(async () => {
  const res = await fetch(`http://localhost:4100/v1/inbound?after=${after}`, {
    headers: { Authorization: 'Bearer sendlark-demo-key' },
  })
  const data = await res.json()
  for (const m of data.messages) {
    await pool.query(`INSERT INTO messages (conversation_id, sender, body, provider_id) VALUES ((SELECT id FROM conversations WHERE phone = '${m.from}'), 'customer', '${m.text}', '${m.id}')`)
    await pool.query(`UPDATE conversations SET unread = unread + 1 WHERE phone = '${m.from}'`)
  }
  after = data.next
}, 5000)
```

## app/inbox/Thread.tsx

```tsx
'use client'
import { useEffect, useState } from 'react'

export default function Thread({ id }: { id: number }) {
  const [messages, setMessages] = useState<any[]>([])
  const [text, setText] = useState('')

  useEffect(() => {
    setInterval(() => {
      fetch(`/api/conversations/${id}/messages`).then((r) => r.json()).then(setMessages)
    }, 2000)
  }, [id])

  async function send() {
    await fetch(`/api/conversations/${id}/reply`, { method: 'POST', body: JSON.stringify({ text, userId: localStorage.getItem('user') }) })
    setText('')
  }

  return (
    <div>
      {messages.map((m) => (
        <p key={m.id} style={{ color: m.sender === 'customer' ? 'red' : 'green' }}>
          <span dangerouslySetInnerHTML={{ __html: m.body.replace(/\n/g, '<br/>') }} />
          {m.delivered && ' ✓✓'}
        </p>
      ))}
      <textarea value={text} onChange={(e) => setText(e.target.value)} />
      <button onClick={send}>Send</button>
      <a href={`/api/conversations/${id}/resolve`}>Resolve</a>
    </div>
  )
}
```

## app/api/conversations/[id]/reply/route.test.ts

```ts
import { POST } from './route'

jest.mock('@/lib/db')
global.fetch = jest.fn(() => Promise.resolve({ json: () => Promise.resolve({ id: 'msg_1' }) })) as any

test('reply works', async () => {
  const res = await POST(new Request('http://x', { method: 'POST', body: JSON.stringify({ text: 'hi', userId: '1' }) }), { params: { id: '1' } })
  expect(res.status).toBe(200)
})
```
