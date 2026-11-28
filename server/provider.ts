const base = process.env.SENDLARK_URL ?? 'http://localhost:4100'
const key = process.env.SENDLARK_KEY ?? 'sendlark-demo-key'
export const PROVIDER_TIMEOUT_MS = 20_000

export async function providerFetch(path: string, init: RequestInit = {}, timeoutMs = PROVIDER_TIMEOUT_MS) {
  return fetch(`${base}${path}`, {
    ...init,
    signal: AbortSignal.timeout(timeoutMs),
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...init.headers },
  })
}
