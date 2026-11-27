const base = process.env.SENDLARK_URL ?? 'http://localhost:4100'
const key = process.env.SENDLARK_KEY ?? 'sendlark-demo-key'

export async function providerFetch(path: string, init: RequestInit = {}) {
  return fetch(`${base}${path}`, { ...init, headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...init.headers } })
}
