import { Router } from 'express'
import type { Pool } from 'pg'
import { providerFetch as defaultProviderFetch } from './provider.ts'
import { normalizePhone } from './identity.ts'
import { conflictsWithInFlightReply, providerReply, replyProblem } from './reply-policy.ts'

type ProviderFetch = typeof defaultProviderFetch
type ReplyRouteDependencies = { pool: Pick<Pool, 'connect' | 'query'>; providerFetch?: ProviderFetch }

export function createReplyRouter({ pool, providerFetch = defaultProviderFetch }: ReplyRouteDependencies) {
  const router = Router()

  router.post('/:id/reply', async (req, res) => {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : ''
    const clientRef = typeof req.body?.clientRef === 'string' ? req.body.clientRef : ''
    if (!text || text.length > 1000 || !clientRef || clientRef.length > 128) return res.status(400).json({ error: 'Enter a message of up to 1,000 characters and retry.' })
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const found = await client.query('SELECT * FROM conversations WHERE id=$1 FOR UPDATE', [req.params.id])
      const conversation = found.rows[0]
      if (!conversation) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'Conversation not found.' }) }
      const problem = replyProblem({ text, clientRef, channel: conversation.channel, phone: conversation.phone, lastCustomerAt: conversation.last_customer_message_at ? new Date(conversation.last_customer_message_at) : null })
      if (problem) { await client.query('ROLLBACK'); return res.status(422).json({ error: problem.includes('24-hour') ? `${problem} An approved template is required; templates are unavailable in this demo.` : problem }) }
      const duplicate = await client.query('SELECT * FROM messages WHERE client_ref=$1', [clientRef])
      let message = duplicate.rows[0]
      if (message && String(message.conversation_id) !== String(conversation.id)) { await client.query('ROLLBACK'); return res.status(409).json({ error: 'This retry key belongs to another conversation.' }) }
      if (message && message.body !== text) { await client.query('ROLLBACK'); return res.status(409).json({ error: 'This retry key is already tied to a different message. Start a new reply.' }) }
      if (message && message.status !== 'sending' && message.status !== 'unknown' && !(message.status === 'failed' && !message.provider_id)) { await client.query('COMMIT'); return res.json({ message, repeated: true }) }
      if (!message) {
        const inFlight = await client.query(
          "SELECT client_ref FROM messages WHERE conversation_id=$1 AND sender='staff' AND status IN ('sending','unknown') AND client_ref<>$2 LIMIT 1",
          [conversation.id, clientRef],
        )
        if (inFlight.rowCount && conflictsWithInFlightReply(inFlight.rows[0].client_ref, clientRef)) {
          await client.query('ROLLBACK')
          return res.status(409).json({ error: 'Another reply for this conversation has an unconfirmed send. Retry that reply with its original key before starting a new one.' })
        }
        const inserted = await client.query(`INSERT INTO messages (conversation_id,sender,sender_name,body,status,client_ref,created_at)
          VALUES ($1,'staff','Demo staff',$2,'sending',$3,now()) RETURNING *`, [conversation.id, text, clientRef])
        message = inserted.rows[0]
      }
      await client.query('COMMIT')
      const response = await providerFetch('/v1/messages', { method: 'POST', body: JSON.stringify(providerReply(normalizePhone(conversation.phone), text, clientRef)) })
      const body = await response.json() as { id?: string; status?: string; error?: string; code?: string }
      if (!response.ok) {
        await pool.query("UPDATE messages SET status='failed',error=$2 WHERE client_ref=$1", [clientRef, body.code ?? body.error ?? `provider_http_${response.status}`])
        return res.status(response.status === 422 ? 422 : 502).json({ error: body.code === 'window_closed' ? 'The 24-hour window is closed; this message was not sent.' : 'Sendlark did not accept the reply. It is marked failed.' })
      }
      const saved = await pool.query("UPDATE messages SET provider_id=$2,status='queued',error=NULL WHERE client_ref=$1 RETURNING *", [clientRef, body.id])
      await pool.query('UPDATE conversations SET resolved=false,last_message_at=now() WHERE id=$1', [conversation.id])
      res.status(202).json({ message: saved.rows[0], notice: 'Accepted by Sendlark; delivery is not yet confirmed.' })
    } catch (error) {
      console.error('Reply operation failed:', error)
      await client.query('ROLLBACK').catch(() => undefined)
      // A network failure is ambiguous; keep a stable key for safe retry and never claim delivery.
      await pool.query("UPDATE messages SET status='unknown',error=$2 WHERE client_ref=$1 AND status='sending'", [clientRef, 'Send result is not confirmed; check provider status before retrying.']).catch(() => undefined)
      res.status(502).json({ error: 'The send result is not confirmed. Retry this same reply safely; Sendlark uses its idempotency key.' })
    } finally { client.release() }
  })

  return router
}
