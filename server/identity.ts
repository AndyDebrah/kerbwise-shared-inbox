export function normalizePhone(value: string): string {
  const digits = value.replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('0044')) return `+${digits.slice(2)}`
  if (digits.startsWith('44')) return `+${digits}`
  if (digits.startsWith('0')) return `+44${digits.slice(1)}`
  return `+${digits}`
}

export function customerKey(channel: string, customer: { phone?: string; email?: string }): string {
  if (channel === 'whatsapp') return normalizePhone(customer.phone ?? '')
  return (customer.email ?? '').trim().toLowerCase()
}

export function asDate(input: string | number): Date {
  if (typeof input === 'number') return new Date(input < 1_000_000_000_000 ? input * 1000 : input)
  return new Date(input)
}

export function lastCustomerAt(messages: Array<{ from: string; at: string | number }>): Date | null {
  const customerMessages = messages.filter((message) => message.from === 'customer')
  if (!customerMessages.length) return null
  return customerMessages.map((message) => asDate(message.at)).reduce((latest, current) => current > latest ? current : latest)
}
