import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { PROVIDER_TIMEOUT_MS, providerFetch } from '../server/provider.ts'

describe('provider request timeout', () => {
  it('bounds provider requests and aborts a request that exceeds its deadline', async () => {
    assert.equal(PROVIDER_TIMEOUT_MS, 20_000)
    const originalFetch = globalThis.fetch
    globalThis.fetch = ((_input: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal
      if (!signal) return reject(new Error('provider request had no timeout signal'))
      signal.addEventListener('abort', () => reject(signal.reason), { once: true })
    })) as typeof fetch
    try {
      await assert.rejects(providerFetch('/test', {}, 1), { name: 'TimeoutError' })
    } finally {
      globalThis.fetch = originalFetch
    }
  })
})
