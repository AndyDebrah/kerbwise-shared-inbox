import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { asDate, customerKey, lastCustomerAt, normalizePhone } from '../server/identity.ts'

describe('legacy customer identity and timestamps', () => {
  for (const [input, expected] of [['07407 351123', '+447407351123'], ['+44 7407-351-123', '+447407351123'], ['00447407351123', '+447407351123']]) {
    it(`normalizes ${input} to ${expected}`, () => assert.equal(normalizePhone(input), expected))
  }

  it('uses normalized phone and email as stable channel-specific keys', () => {
    assert.equal(customerKey('whatsapp', { phone: '07407 351123' }), '+447407351123')
    assert.equal(customerKey('web', { email: ' Shop@Example.COM ' }), 'shop@example.com')
  })

  it('converts ISO, seconds and milliseconds to the same instant', () => {
    const iso = '2026-11-12T12:00:00.000Z'
    const milliseconds = Date.parse(iso)
    const seconds = milliseconds / 1000
    assert.equal(asDate(iso).getTime(), milliseconds)
    assert.equal(asDate(milliseconds).getTime(), milliseconds)
    assert.equal(asDate(seconds).getTime(), milliseconds)
  })

  it('finds the last customer message for the WhatsApp window', () => {
    const result = lastCustomerAt([{ from: 'customer', at: '2026-11-12T10:20:00Z' }, { from: 'staff', at: '2026-11-12T10:15:00Z' }, { from: 'customer', at: '2026-11-12T10:00:00Z' }])
    assert.equal(result?.toISOString(), '2026-11-12T10:20:00.000Z')
  })
})
