import { pool } from './db.ts'
import { providerFetch } from './provider.ts'
import { normalizePhone } from './identity.ts'

let running = false
export async function pollInboundOnce() {
  const cursorResult = await pool.query("SELECT value FROM app_state WHERE key='inbound_cursor'")
  const after = cursorResult.rows[0]?.value ?? ''
  const response = await providerFetch(`/v1/inbound?after=${encodeURIComponent(after)}&limit=10`)
  if (!response.ok) throw new Error(`Sendlark inbound returned ${response.status}`)
  const payload = await response.json() as { messages: Array<{ id: string; from: string; type: string; text: string; receivedAt: string }>; next: string }
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    for (const message of payload.messages) {
      const phone = normalizePhone(message.from)
      let convo = await client.query("SELECT id FROM conversations WHERE channel='whatsapp' AND customer_key=$1 FOR UPDATE", [phone])
      if (!convo.rowCount) {
        convo = await client.query("INSERT INTO conversations (channel,customer_key,phone,customer_name) VALUES ('whatsapp',$1,$1,'New customer') ON CONFLICT (channel,customer_key) DO UPDATE SET phone=EXCLUDED.phone RETURNING id", [phone])
      }
      const inserted = await client.query(
        `INSERT INTO messages (conversation_id,source_id,sender,body,message_type,status,created_at)
         VALUES ($1,$2,'customer',$3,$4,'received',$5) ON CONFLICT (source_id) DO NOTHING RETURNING id`,
        [convo.rows[0].id, message.id, message.text ?? '', message.type ?? 'text', message.receivedAt],
      )
      if (inserted.rowCount) {
        await client.query('UPDATE conversations SET resolved=false,last_customer_message_at=$2,last_message_at=$2 WHERE id=$1', [convo.rows[0].id, message.receivedAt])
      }
    }
    await client.query("INSERT INTO app_state (key,value) VALUES ('inbound_cursor',$1) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value,updated_at=now()", [payload.next ?? after])
    await client.query('COMMIT')
    return payload.messages.length
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally { client.release() }
}

export function startInboundPoller() {
  if (running) return
  running = true
  let busy = false
  const tick = async () => {
    if (busy) return
    busy = true
    try { await pollInboundOnce() } catch (error) { console.error('Inbound poll failed; cursor will be retried:', error) }
    finally { busy = false }
  }
  void tick()
  setInterval(tick, 4000)
}
