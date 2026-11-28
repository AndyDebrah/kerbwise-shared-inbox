import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { pool } from './db.ts'
import { providerFetch } from './provider.ts'
import { startInboundPoller } from './inbound.ts'
import { startDeliveryPoller } from './delivery.ts'
import { createReplyRouter } from './reply-route.ts'

const app = express()
app.use(cors())
app.use(express.json({ limit: '32kb' }))
app.use('/api/conversations', createReplyRouter({ pool, providerFetch }))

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
