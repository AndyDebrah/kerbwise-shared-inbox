import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import express from 'express'
import pg from 'pg'
import type { Pool } from 'pg'
import { createReplyRouter } from '../server/reply-route.ts'

const databaseUrl = process.env.REPLY_TEST_DATABASE_URL

describe('reply route with PostgreSQL', { skip: !databaseUrl && 'set REPLY_TEST_DATABASE_URL to run disposable-schema integration tests' }, () => {
  const schema = `reply_test_${randomUUID().replaceAll('-', '')}`
  let admin: pg.Client | undefined
  let pool: pg.Pool | undefined

  before(async () => {
    if (!databaseUrl) return
    admin = new pg.Client({ connectionString: databaseUrl! })
    await admin.connect()
    await admin.query(`CREATE SCHEMA "${schema}"`)
    pool = new pg.Pool({ connectionString: databaseUrl!, options: `-c search_path=${schema}` })
    const migration = await readFile(new URL('../db/migrations/001_init.sql', import.meta.url), 'utf8')
    await pool.query(migration)
  })

  after(async () => {
    await pool?.end()
    if (admin) {
      await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`)
      await admin.end()
    }
  })

  async function createConversation() {
    const result = await pool!.query(
      `INSERT INTO conversations (channel,customer_key,phone,last_customer_message_at,resolved)
       VALUES ('whatsapp',$1,'+447700900123',now(),true) RETURNING id`,
      [`customer-${randomUUID()}`],
    )
    return Number(result.rows[0].id)
  }

  async function startRoute(providerFetch: (path: string, init?: RequestInit) => Promise<Response>) {
    const app = express()
    app.use(express.json())
    app.use('/api/conversations', createReplyRouter({ pool: pool! as Pick<Pool, 'connect' | 'query'>, providerFetch }))
    const server = app.listen(0, '127.0.0.1')
    await new Promise<void>((resolve) => server.once('listening', resolve))
    const address = server.address()
    assert.ok(address && typeof address !== 'string')
    return {
      baseUrl: `http://127.0.0.1:${address.port}/api/conversations`,
      close: async () => {
        server.closeAllConnections()
        await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
      },
    }
  }

  async function postReply(baseUrl: string, conversationId: number, text: string, clientRef: string) {
    const response = await fetch(`${baseUrl}/${conversationId}/reply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, clientRef }),
    })
    return { response, body: await response.json() as Record<string, any> }
  }

  it('persists a successful provider acceptance and reopens the real conversation row', async () => {
    const conversationId = await createConversation()
    const providerId = `pg_provider_success_${randomUUID()}`
    const route = await startRoute(async () => new Response(JSON.stringify({ id: providerId, status: 'queued' }), {
      status: 202,
      headers: { 'Content-Type': 'application/json' },
    }))
    try {
      const { response, body } = await postReply(route.baseUrl, conversationId, 'PostgreSQL route test.', 'pg-success')
      assert.equal(response.status, 202)
      assert.equal(body.message.status, 'queued')
      assert.match(body.notice, /not yet confirmed/)
      const stored = await pool!.query('SELECT sender,body,status,client_ref,provider_id FROM messages WHERE conversation_id=$1', [conversationId])
      assert.deepEqual(stored.rows, [{ sender: 'staff', body: 'PostgreSQL route test.', status: 'queued', client_ref: 'pg-success', provider_id: providerId }])
      const conversation = await pool!.query('SELECT resolved FROM conversations WHERE id=$1', [conversationId])
      assert.equal(conversation.rows[0].resolved, false)
    } finally {
      await route.close()
      await pool!.query('DELETE FROM conversations WHERE id=$1', [conversationId])
    }
  })

  it('persists a provider rejection as failed with no provider message ID', async () => {
    const conversationId = await createConversation()
    const route = await startRoute(async () => new Response(JSON.stringify({ code: 'unavailable' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    }))
    try {
      const { response, body } = await postReply(route.baseUrl, conversationId, 'Provider rejection test.', 'pg-rejected')
      assert.equal(response.status, 502)
      assert.match(body.error, /marked failed/)
      const stored = await pool!.query('SELECT status,error,provider_id,client_ref FROM messages WHERE conversation_id=$1', [conversationId])
      assert.deepEqual(stored.rows, [{ status: 'failed', error: 'unavailable', provider_id: null, client_ref: 'pg-rejected' }])
      const conversation = await pool!.query('SELECT resolved FROM conversations WHERE id=$1', [conversationId])
      assert.equal(conversation.rows[0].resolved, true)
    } finally {
      await route.close()
      await pool!.query('DELETE FROM conversations WHERE id=$1', [conversationId])
    }
  })

  it('rejects a different key during a real PostgreSQL in-flight send', async () => {
    const conversationId = await createConversation()
    let providerEntered!: () => void
    let releaseProvider!: (response: Response) => void
    const entered = new Promise<void>((resolve) => { providerEntered = resolve })
    const pending = new Promise<Response>((resolve) => { releaseProvider = resolve })
    const route = await startRoute(async () => {
      providerEntered()
      return pending
    })
    try {
      const firstPromise = postReply(route.baseUrl, conversationId, 'First real DB reply.', 'pg-inflight-1')
      await entered
      const second = await postReply(route.baseUrl, conversationId, 'Second real DB reply.', 'pg-inflight-2')
      assert.equal(second.response.status, 409)
      const whilePending = await pool!.query('SELECT status,client_ref FROM messages WHERE conversation_id=$1', [conversationId])
      assert.deepEqual(whilePending.rows, [{ status: 'sending', client_ref: 'pg-inflight-1' }])
      assert.equal(whilePending.rowCount, 1)

      releaseProvider(new Response(JSON.stringify({ id: `pg_inflight_${randomUUID()}`, status: 'queued' }), {
        status: 202,
        headers: { 'Content-Type': 'application/json' },
      }))
      const first = await firstPromise
      assert.equal(first.response.status, 202)
      const finalState = await pool!.query('SELECT status,client_ref FROM messages WHERE conversation_id=$1', [conversationId])
      assert.equal(finalState.rowCount, 1)
      assert.deepEqual(finalState.rows, [{ status: 'queued', client_ref: 'pg-inflight-1' }])
    } finally {
      releaseProvider?.(new Response(JSON.stringify({ id: `pg_cleanup_${randomUUID()}`, status: 'queued' }), { status: 202 }))
      await route.close()
      await pool!.query('DELETE FROM conversations WHERE id=$1', [conversationId])
    }
  })

  it('persists unknown after a timeout, then safely resolves the same row on same-key retry', async () => {
    const conversationId = await createConversation()
    const clientRef = `pg-ambiguous-${randomUUID()}`
    let providerCalls = 0
    const route = await startRoute(async (_path, init) => {
      const payload = JSON.parse(String(init?.body)) as { clientRef: string }
      if (payload.clientRef !== clientRef) throw new Error('unexpected retry key')
      providerCalls++
      if (providerCalls === 1) throw new DOMException('response lost after acceptance', 'TimeoutError')
      return new Response(JSON.stringify({ id: 'pg_ambiguous_accepted', status: 'queued' }), {
        status: 202,
        headers: { 'Content-Type': 'application/json' },
      })
    })
    try {
      const first = await postReply(route.baseUrl, conversationId, 'Ambiguous PostgreSQL reply.', clientRef)
      assert.equal(first.response.status, 502)
      const unknown = await pool!.query('SELECT status,provider_id,client_ref FROM messages WHERE conversation_id=$1', [conversationId])
      assert.deepEqual(unknown.rows, [{ status: 'unknown', provider_id: null, client_ref: clientRef }])

      const retry = await postReply(route.baseUrl, conversationId, 'Ambiguous PostgreSQL reply.', clientRef)
      assert.equal(retry.response.status, 202)
      assert.equal(retry.body.message.provider_id, 'pg_ambiguous_accepted')
      const reconciled = await pool!.query('SELECT status,provider_id,client_ref FROM messages WHERE conversation_id=$1', [conversationId])
      assert.deepEqual(reconciled.rows, [{ status: 'queued', provider_id: 'pg_ambiguous_accepted', client_ref: clientRef }])
      assert.equal(reconciled.rowCount, 1)
      assert.equal(providerCalls, 2)
    } finally {
      await route.close()
      await pool!.query('DELETE FROM conversations WHERE id=$1', [conversationId])
    }
  })
})
