import { readFile } from 'node:fs/promises'
import { pool } from '../server/db.ts'
import { asDate, customerKey, lastCustomerAt, normalizePhone } from '../server/identity.ts'
import { sameImportedMessage } from '../server/import-utils.ts'

type LegacyMessage = { id?: string; from: string; text?: string; at: string | number; type?: string }
type LegacyConversation = { id: string; channel: 'whatsapp' | 'web'; customer: { name?: string; phone?: string; email?: string }; resolved?: boolean; messages: LegacyMessage[] }
const path = process.argv[2]
if (!path) throw new Error('Usage: npm run import:sample or npm run import:export')
const data = JSON.parse(await readFile(path, 'utf8')) as { conversations: LegacyConversation[] }
let count = 0
let skipped = 0

const client = await pool.connect()
try {
  await client.query('BEGIN')
  for (const conv of data.conversations) {
    if (conv.channel === 'whatsapp' && !normalizePhone(conv.customer.phone ?? '')) throw new Error(`WhatsApp conversation ${conv.id} has no usable phone number`)
    if (conv.channel === 'web' && !conv.customer.email?.trim()) throw new Error(`Web conversation ${conv.id} has no usable email address`)
    const phone = conv.channel === 'whatsapp' ? normalizePhone(conv.customer.phone ?? '') : null
    const key = customerKey(conv.channel, { ...conv.customer, phone: phone ?? undefined })
    const timestamps = conv.messages.map((m) => asDate(m.at)).filter((d) => !Number.isNaN(d.valueOf()))
    const lastAt = timestamps.length ? new Date(Math.max(...timestamps.map(Number))) : null
    const lastCustomer = lastCustomerAt(conv.messages)
    const result = await client.query(
      `INSERT INTO conversations (channel, customer_key, customer_name, phone, email, resolved, last_customer_message_at, last_message_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (channel, customer_key) DO UPDATE SET
         customer_name = COALESCE(conversations.customer_name, EXCLUDED.customer_name),
         phone = COALESCE(conversations.phone, EXCLUDED.phone),
         email = COALESCE(conversations.email, EXCLUDED.email),
         resolved = CASE WHEN EXCLUDED.last_customer_message_at > conversations.last_customer_message_at THEN false ELSE conversations.resolved AND EXCLUDED.resolved END,
         last_customer_message_at = GREATEST(conversations.last_customer_message_at, EXCLUDED.last_customer_message_at),
         last_message_at = GREATEST(conversations.last_message_at, EXCLUDED.last_message_at)
       RETURNING id`,
      [conv.channel, key, conv.customer.name ?? null, phone, conv.customer.email?.trim().toLowerCase() ?? null, !!conv.resolved, lastCustomer, lastAt],
    )
    const id = result.rows[0].id as string
    await client.query(
      `INSERT INTO conversation_sources (source, source_id, conversation_id) VALUES ('legacy', $1, $2)
       ON CONFLICT (source, source_id) DO UPDATE SET conversation_id = EXCLUDED.conversation_id`, [conv.id, id],
    )
    for (const message of conv.messages) {
      const at = asDate(message.at)
      const sender = message.from === 'customer' ? 'customer' : 'staff'
      const body = message.text ?? ''
      const messageType = message.type ?? 'text'
      const existing = message.id ? await client.query('SELECT conversation_id,sender,body,message_type,created_at FROM messages WHERE source_id=$1', [message.id]) : { rows: [] }
      if (existing.rows[0] && !sameImportedMessage({
        conversationId: existing.rows[0].conversation_id,
        sender: existing.rows[0].sender,
        body: existing.rows[0].body,
        messageType: existing.rows[0].message_type,
        at: existing.rows[0].created_at,
      }, { conversationId: id, sender, body, messageType, at })) {
        throw new Error(`Conflicting content for source message ID ${message.id}; import stopped for review`)
      }
      const inserted = await client.query(
        `INSERT INTO messages (conversation_id, source_id, sender, sender_name, body, message_type, status, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,'received',$7) ON CONFLICT (source_id) DO NOTHING`,
        [id, message.id ?? null, sender, message.from === 'customer' ? null : 'Shop team', body, messageType, at],
      )
      if (inserted.rowCount) count++
      else skipped++
    }
  }
  await client.query('COMMIT')
  console.log(`Imported ${data.conversations.length} source conversations and ${count} new source messages (${skipped} repeats skipped; existing customer histories merged).`)
} catch (error) {
  await client.query('ROLLBACK')
  throw error
} finally {
  client.release()
  await pool.end()
}
