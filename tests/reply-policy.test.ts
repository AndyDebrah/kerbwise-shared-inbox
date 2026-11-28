import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { conflictsWithInFlightReply, deliveryStatus, providerReply, replyProblem } from '../server/reply-policy.ts'

const now = Date.parse('2026-11-12T12:00:00Z')
const context = { text: 'Thanks, we’ll check that.', clientRef: 'reply-123', channel: 'whatsapp', phone: '+447700900123', lastCustomerAt: new Date(now - 60_000), now }

describe('reply safety', () => {
  it('preserves apostrophes and the idempotency key in the provider payload', () => {
    const text = "It's on its way."
    assert.equal(replyProblem({ ...context, text }), null)
    assert.deepEqual(providerReply(context.phone, text, context.clientRef), { to: context.phone, text, clientRef: context.clientRef })
  })
  it('blocks free text after the 24-hour customer service window', () => {
    assert.match(replyProblem({ ...context, lastCustomerAt: new Date(now - 25 * 60 * 60 * 1000) }) ?? '', /24-hour/)
  })
  it('blocks a website thread without a WhatsApp destination', () => {
    assert.match(replyProblem({ ...context, channel: 'web', phone: null }) ?? '', /WhatsApp destination/)
  })
  it('keeps accepted, sent and delivered as distinct provider states', () => {
    assert.equal(deliveryStatus('queued'), 'queued')
    assert.equal(deliveryStatus('sent'), 'sent')
    assert.equal(deliveryStatus('delivered'), 'delivered')
    assert.equal(deliveryStatus('unexpected'), 'unknown')
  })
  it('allows retrying the active key but blocks a different concurrent reply key', () => {
    assert.equal(conflictsWithInFlightReply('reply-123', 'reply-123'), false)
    assert.equal(conflictsWithInFlightReply('reply-123', 'reply-456'), true)
    assert.equal(conflictsWithInFlightReply(null, 'reply-456'), false)
  })
})
