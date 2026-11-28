export type ReplyContext = { text: string; clientRef: string; channel: string; phone: string | null; lastCustomerAt: Date | null; now?: number }

export function replyProblem(context: ReplyContext): string | null {
  if (!context.text.trim() || context.text.trim().length > 1000) return 'Enter a message of up to 1,000 characters.'
  if (!context.clientRef || context.clientRef.length > 128) return 'A stable retry key is required.'
  if (context.channel !== 'whatsapp' || !context.phone) return 'This conversation has no WhatsApp destination.'
  const receivedAt = context.lastCustomerAt?.getTime() ?? 0
  if (!receivedAt || (context.now ?? Date.now()) - receivedAt > 24 * 60 * 60 * 1000) return 'The 24-hour WhatsApp reply window has closed.'
  return null
}

export function providerReply(to: string, text: string, clientRef: string) { return { to, text, clientRef } }

export function conflictsWithInFlightReply(existingClientRef: string | null, clientRef: string): boolean {
  return existingClientRef !== null && existingClientRef !== clientRef
}

export function deliveryStatus(value: string): 'queued' | 'sent' | 'delivered' | 'read' | 'failed' | 'unknown' {
  return ['queued', 'sent', 'delivered', 'read', 'failed'].includes(value) ? value as ReturnType<typeof deliveryStatus> : 'unknown'
}
