import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { asDate, customerKey } from '../server/identity.ts'
import { sameImportedMessage } from '../server/import-utils.ts'

type LegacyMessage = { id: string; from: string; at: string | number; text?: string; type?: string }
type LegacyConversation = { id: string; channel: string; customer: { phone?: string; email?: string }; messages: LegacyMessage[] }
const fixture = JSON.parse(readFileSync(new URL('../conversations-export.json', import.meta.url), 'utf8')) as { conversations: LegacyConversation[] }

describe('real export import assumptions', () => {
  it('contains the expected source conversations and complete message history', () => {
    assert.equal(fixture.conversations.length, 36)
    assert.equal(fixture.conversations.reduce((sum, c) => sum + c.messages.length, 0), 169)
  })

  it('merges only the five repeated channel-scoped customer identities', () => {
    const groups = new Map<string, string[]>()
    for (const c of fixture.conversations) {
      const key = `${c.channel}:${customerKey(c.channel, c.customer)}`
      groups.set(key, [...(groups.get(key) ?? []), c.id])
    }
    assert.equal(groups.size, 31)
    assert.equal([...groups.values()].filter((ids) => ids.length > 1).length, 5)
  })

  it('parses mixed timestamps and identifies only the exact repeated source record', () => {
    const byId = new Map<string, Array<{ conversation: string; message: LegacyMessage }>>()
    for (const c of fixture.conversations) for (const m of c.messages) {
      byId.set(m.id, [...(byId.get(m.id) ?? []), { conversation: c.id, message: m }])
      assert.ok(Number.isFinite(asDate(m.at).getTime()), `invalid timestamp in ${c.id}/${m.id}`)
    }
    assert.equal(byId.size, 168)
    const duplicates = [...byId.values()].filter((records) => records.length > 1)
    assert.equal(duplicates.length, 1)
    assert.equal(duplicates[0].length, 2)
    assert.deepEqual(duplicates[0][0], duplicates[0][1])
    assert.equal(duplicates[0][0].conversation, 'c_6')
    const [duplicate] = duplicates[0]
    const canonical = { conversationId: 6, sender: 'staff', body: duplicate.message.text ?? '', messageType: duplicate.message.type ?? 'text', at: duplicate.message.at }
    assert.equal(sameImportedMessage(canonical, canonical), true)
    assert.equal(sameImportedMessage(canonical, { ...canonical, body: 'Conflicting edit' }), false)
  })
})
