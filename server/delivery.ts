import { pool } from './db.ts'
import { providerFetch } from './provider.ts'
import { deliveryStatus } from './reply-policy.ts'

let running = false
export function startDeliveryPoller() {
  if (running) return
  running = true
  let busy = false
  const tick = async () => {
    if (busy) return
    busy = true
    try {
    const queued = await pool.query("SELECT id,provider_id FROM messages WHERE sender='staff' AND provider_id IS NOT NULL AND status IN ('queued','sent','delivered') ORDER BY id LIMIT 50").catch(() => ({ rows: [] as Array<{id:number;provider_id:string}> }))
    for (const msg of queued.rows) {
      try {
        const response = await providerFetch(`/v1/messages/${encodeURIComponent(msg.provider_id)}`)
        if (!response.ok) continue
        const state = await response.json() as { status: string; error?: string }
        const allowed = deliveryStatus(state.status)
        await pool.query('UPDATE messages SET status=$2,error=$3 WHERE id=$1', [msg.id, allowed, state.error ?? null])
      } catch (error) { console.error('Delivery status check failed:', error) }
    }
    } finally { busy = false }
  }
  void tick()
  setInterval(tick, 3000)
}
