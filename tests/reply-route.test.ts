import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import type { Pool } from 'pg'
import { createReplyRouter } from '../server/reply-route.ts'

type Conversation = {
  id: number
  channel: 'whatsapp' | 'web'
  phone: string | null
  last_customer_message_at: Date
  resolved: boolean
  last_message_at: Date | null
}

type Message = {
  id: number
  conversation_id: number
  sender: 'staff'
  sender_name: string
  body: string
  status: string
  client_ref: string
  provider_id: string | null
  error: string | null
  created_at: Date
}

type QueryResult = { rows: Record<string, any>[]; rowCount: number }

// SQL-aware test double: the real Express route issues the same parameterized queries,
// and assertions inspect its persisted state after each request.
class ReplyDatabase {
  conversations: Conversation[] = [{
    id: 1,
    channel: 'whatsapp',
    phone: '+447700900123',
    last_customer_message_at: new Date(Date.now() - 60_000),
    resolved: true,
    last_message_at: null,
  }]
  messages: Message[] = []
  private nextId = 1

  readonly pool = {
    connect: async () => {
      let before: { conversations: Conversation[]; messages: Message[]; nextId: number } | undefined
      const query = async (sql: string, params: unknown[] = []): Promise<QueryResult> => {
        const normalized = sql.replace(/\s+/g, ' ').trim().toLowerCase()
        if (normalized === 'begin') {
          before = structuredClone({ conversations: this.conversations, messages: this.messages, nextId: this.nextId })
          return { rows: [], rowCount: 0 }
        }
        if (normalized === 'commit') { before = undefined; return { rows: [], rowCount: 0 } }
        if (normalized === 'rollback') {
          if (before) {
            this.conversations = before.conversations
            this.messages = before.messages
            this.nextId = before.nextId
            before = undefined
          }
          return { rows: [], rowCount: 0 }
        }
        if (normalized.startsWith('select * from conversations where id=$1')) {
          const row = this.conversations.find((conversation) => String(conversation.id) === String(params[0]))
          return { rows: row ? [structuredClone(row)] : [], rowCount: row ? 1 : 0 }
        }
        if (normalized === 'select * from messages where client_ref=$1') {
          const row = this.messages.find((message) => message.client_ref === params[0])
          return { rows: row ? [structuredClone(row)] : [], rowCount: row ? 1 : 0 }
        }
        if (normalized.startsWith('select client_ref from messages where conversation_id=$1')) {
          const row = this.messages.find((message) => message.conversation_id === Number(params[0])
            && (message.status === 'sending' || message.status === 'unknown')
            && message.client_ref !== params[1])
          return { rows: row ? [{ client_ref: row.client_ref }] : [], rowCount: row ? 1 : 0 }
        }
        if (normalized.startsWith('insert into messages')) {
          const message: Message = {
            id: this.nextId++,
            conversation_id: Number(params[0]),
            sender: 'staff',
            sender_name: 'Demo staff',
            body: String(params[1]),
            status: 'sending',
            client_ref: String(params[2]),
            provider_id: null,
            error: null,
            created_at: new Date(),
          }
          this.messages.push(message)
          return { rows: [structuredClone(message)], rowCount: 1 }
        }
        if (normalized.startsWith("update messages set status='failed'")) {
          const message = this.messages.find((item) => item.client_ref === params[0])
          if (message) { message.status = 'failed'; message.error = String(params[1]) }
          return { rows: [], rowCount: message ? 1 : 0 }
        }
        if (normalized.startsWith("update messages set status='unknown'")) {
          const message = this.messages.find((item) => item.client_ref === params[0] && item.status === 'sending')
          if (message) { message.status = 'unknown'; message.error = String(params[1]) }
          return { rows: [], rowCount: message ? 1 : 0 }
        }
        if (normalized.startsWith("update messages set provider_id=$2,status='queued'")) {
          const message = this.messages.find((item) => item.client_ref === params[0])
          if (message) { message.provider_id = String(params[1]); message.status = 'queued'; message.error = null }
          return { rows: message ? [structuredClone(message)] : [], rowCount: message ? 1 : 0 }
        }
        if (normalized.startsWith('update conversations set resolved=false')) {
          const conversation = this.conversations.find((item) => item.id === Number(params[0]))
          if (conversation) { conversation.resolved = false; conversation.last_message_at = new Date() }
          return { rows: [], rowCount: conversation ? 1 : 0 }
        }
        throw new Error(`Unexpected SQL in reply route test: ${sql}`)
      }
      return { query, release() {} }
    },
    query: async (sql: string, params: unknown[] = []) => {
      const client = await this.pool.connect()
      try { return await client.query(sql, params) }
      finally { client.release() }
    },
  } as unknown as Pick<Pool, 'connect' | 'query'>
}

async function startRoute(db: ReplyDatabase, providerFetch: (path: string, init?: RequestInit) => Promise<Response>) {
  const app = express()
  app.use(express.json())
  app.use('/api/conversations', createReplyRouter({ pool: db.pool, providerFetch }))
  const server = app.listen(0, '127.0.0.1')
  await new Promise<void>((resolve) => server.once('listening', resolve))
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  return {
    url: `http://127.0.0.1:${address.port}/api/conversations/1/reply`,
    close: async () => {
      server.closeAllConnections()
      await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
    },
  }
}

async function submit(url: string, text: string, clientRef: string) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, clientRef }),
  })
  return { response, body: await response.json() as Record<string, any> }
}

function jsonResponse(body: unknown, status = 202) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

describe('reply route with persisted state', () => {
  it('submits a successful reply and persists the provider ID and queued state', async () => {
    const db = new ReplyDatabase()
    let sentPayload: Record<string, string> | undefined
    const route = await startRoute(db, async (_path, init) => {
      sentPayload = JSON.parse(String(init?.body))
      return jsonResponse({ id: 'msg_success', status: 'queued' })
    })
    try {
      const { response, body } = await submit(route.url, "We'll check this now.", 'reply-success')
      assert.equal(response.status, 202)
      assert.equal(body.message.status, 'queued')
      assert.match(body.notice, /not yet confirmed/)
      assert.deepEqual(sentPayload, { to: '+447700900123', text: "We'll check this now.", clientRef: 'reply-success' })
      assert.equal(db.messages.length, 1)
      assert.deepEqual(
        { text: db.messages[0].body, ref: db.messages[0].client_ref, status: db.messages[0].status, providerId: db.messages[0].provider_id },
        { text: "We'll check this now.", ref: 'reply-success', status: 'queued', providerId: 'msg_success' },
      )
      assert.equal(db.conversations[0].resolved, false)
    } finally { await route.close() }
  })

  it('returns a provider failure and persists failed status without claiming delivery', async () => {
    const db = new ReplyDatabase()
    const route = await startRoute(db, async () => jsonResponse({ code: 'unavailable' }, 503))
    try {
      const { response, body } = await submit(route.url, 'Please check my order.', 'reply-failed')
      assert.equal(response.status, 502)
      assert.match(body.error, /marked failed/)
      assert.equal(db.messages.length, 1)
      assert.equal(db.messages[0].status, 'failed')
      assert.equal(db.messages[0].error, 'unavailable')
      assert.equal(db.messages[0].provider_id, null)
      assert.equal(db.conversations[0].resolved, true)
    } finally { await route.close() }
  })

  it('returns the existing record for a successful same-clientRef retry', async () => {
    const db = new ReplyDatabase()
    let providerCalls = 0
    const route = await startRoute(db, async () => {
      providerCalls++
      return jsonResponse({ id: 'msg_once', status: 'queued' })
    })
    try {
      const first = await submit(route.url, 'One reply only.', 'reply-idempotent')
      const second = await submit(route.url, 'One reply only.', 'reply-idempotent')
      assert.equal(first.response.status, 202)
      assert.equal(second.response.status, 200)
      assert.equal(second.body.repeated, true)
      assert.equal(second.body.message.provider_id, 'msg_once')
      assert.equal(providerCalls, 1)
      assert.equal(db.messages.length, 1)
      assert.equal(db.messages[0].status, 'queued')
    } finally { await route.close() }
  })

  it('rejects a different key while the previous provider request is unconfirmed', async () => {
    const db = new ReplyDatabase()
    let providerEntered!: () => void
    let releaseProvider!: (response: Response) => void
    const entered = new Promise<void>((resolve) => { providerEntered = resolve })
    const pending = new Promise<Response>((resolve) => { releaseProvider = resolve })
    let providerCalls = 0
    const route = await startRoute(db, async () => {
      providerCalls++
      providerEntered()
      return pending
    })
    try {
      const firstPromise = submit(route.url, 'First reply.', 'reply-in-flight-1')
      await entered
      const second = await submit(route.url, 'Another reply.', 'reply-in-flight-2')
      assert.equal(second.response.status, 409)
      assert.match(second.body.error, /unconfirmed send/)
      assert.equal(db.messages.length, 1)
      assert.equal(db.messages[0].status, 'sending')
      assert.equal(db.messages[0].client_ref, 'reply-in-flight-1')
      assert.equal(providerCalls, 1)
      releaseProvider(jsonResponse({ id: 'msg_in_flight', status: 'queued' }))
      const first = await firstPromise
      assert.equal(first.response.status, 202)
      assert.equal(db.messages.length, 1)
      assert.equal(db.messages[0].status, 'queued')
    } finally {
      releaseProvider?.(jsonResponse({ id: 'msg_cleanup', status: 'queued' }))
      await route.close()
    }
  })

  it('marks a provider timeout as unknown and blocks a new key until reconciled', async () => {
    const db = new ReplyDatabase()
    let providerCalls = 0
    const route = await startRoute(db, async () => {
      providerCalls++
      throw new DOMException('provider timed out', 'TimeoutError')
    })
    try {
      const timedOut = await submit(route.url, 'A message with an uncertain outcome.', 'reply-timeout')
      assert.equal(timedOut.response.status, 502)
      assert.match(timedOut.body.error, /not confirmed/)
      assert.equal(db.messages.length, 1)
      assert.equal(db.messages[0].status, 'unknown')
      assert.equal(db.messages[0].provider_id, null)
      const differentKey = await submit(route.url, 'Do not send this yet.', 'reply-timeout-new-key')
      assert.equal(differentKey.response.status, 409)
      assert.equal(db.messages.length, 1)
      assert.equal(providerCalls, 1)
    } finally { await route.close() }
  })

  it('recovers an accepted-but-unanswered send by retrying the same key', async () => {
    const db = new ReplyDatabase()
    const providerAccepted = new Map<string, string>()
    let providerCalls = 0
    const route = await startRoute(db, async (_path, init) => {
      providerCalls++
      const payload = JSON.parse(String(init?.body)) as { clientRef: string }
      let id = providerAccepted.get(payload.clientRef)
      if (!id) {
        id = 'msg_accepted_before_timeout'
        providerAccepted.set(payload.clientRef, id)
        throw new DOMException('response lost after provider acceptance', 'TimeoutError')
      }
      return jsonResponse({ id, status: 'queued' })
    })
    try {
      const first = await submit(route.url, 'Please confirm my order.', 'reply-ambiguous')
      assert.equal(first.response.status, 502)
      assert.equal(db.messages[0].status, 'unknown')
      assert.equal(db.messages.length, 1)
      const retry = await submit(route.url, 'Please confirm my order.', 'reply-ambiguous')
      assert.equal(retry.response.status, 202)
      assert.equal(retry.body.message.provider_id, 'msg_accepted_before_timeout')
      assert.equal(db.messages.length, 1)
      assert.equal(db.messages[0].status, 'queued')
      assert.equal(db.messages[0].provider_id, 'msg_accepted_before_timeout')
      assert.equal(providerCalls, 2)
      assert.deepEqual([...providerAccepted.keys()], ['reply-ambiguous'])
    } finally { await route.close() }
  })
})
