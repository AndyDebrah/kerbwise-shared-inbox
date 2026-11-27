import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { pool } from './db.ts'
import { providerFetch } from './provider.ts'
import { startInboundPoller } from './inbound.ts'
import { startDeliveryPoller } from './delivery.ts'
import { normalizePhone } from './identity.ts'
import { providerReply, replyProblem } from './reply-policy.ts'

const app = express()
app.use(cors())
app.use(express.json({ limit: '32kb' }))

app.get('/api/conversations', async (_req, res) => {
  try {
    const result = await pool.query(`SELECT c.*, latest.body AS preview, latest.sender AS last_sender,
        (NOT c.resolved AND c.last_customer_message_at IS NOT NULL AND c.last_customer_message_at > COALESCE(staff.last_staff_message_at, '-infinity'::timestamptz)) AS waiting
      FROM conversations c
      LEFT JOIN LATERAL (SELECT body,sender FROM messages WHERE conversation_id=c.id ORDER BY created_at DESC,id DESC LIMIT 1) latest ON true
      LEFT JOIN LATERAL (SELECT max(created_at) AS last_staff_message_at FROM messages WHERE conversation_id=c.id AND sender='staff') staff ON true
      ORDER BY waiting DESC, c.last_message_at DESC NULLS LAST, c.id`)
    res.json(result.rows)
  } catch (error) { console.error(error); res.status(500).json({ error: 'Could not load conversations.' }) }
})

app.get('/api/conversations/:id/messages', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM messages WHERE conversation_id=$1 ORDER BY created_at,id', [req.params.id])
    res.json(result.rows)
  } catch (error) { console.error(error); res.status(500).json({ error: 'Could not load this thread.' }) }
})

app.post('/api/conversations/:id/reply', async (req, res) => {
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

app.patch('/api/conversations/:id/resolve', async (req, res) => {
  try {
    const resolved = req.body?.resolved === true
    const result = await pool.query('UPDATE conversations SET resolved=$2 WHERE id=$1 RETURNING id,resolved', [req.params.id, resolved])
    if (!result.rowCount) return res.status(404).json({ error: 'Conversation not found.' })
    res.json(result.rows[0])
  } catch (error) { console.error(error); res.status(500).json({ error: 'Could not update conversation.' }) }
})

app.get('/api/health', async (_req, res) => {
  try { await pool.query('SELECT 1'); res.json({ ok: true }) } catch { res.status(503).json({ ok: false }) }
})

const port = Number(process.env.PORT ?? 3001)
await pool.query(await (await import('node:fs/promises')).readFile(new URL('../db/migrations/001_init.sql', import.meta.url), 'utf8'))
app.listen(port, () => console.log(`Inbox API listening on http://localhost:${port}`))
startInboundPoller()
startDeliveryPoller()
