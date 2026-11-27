export type Conversation = {
  id: number
  channel: string
  customer_name: string | null
  phone: string | null
  email: string | null
  resolved: boolean
  waiting: boolean
  last_customer_message_at: string | null
  last_message_at: string | null
  preview: string | null
  last_sender: string | null
}

export type Message = {
  id: number
  conversation_id: number
  sender: string
  sender_name: string | null
  body: string
  message_type: string
  provider_id: string | null
  client_ref: string | null
  status: string
  error: string | null
  created_at: string
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
    this.name = 'ApiError'
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  })
  let body: { error?: string }
  try {
    body = await response.json() as { error?: string }
  } catch {
    body = {}
  }
  if (!response.ok) throw new ApiError(body.error ?? 'The server could not complete the request.', response.status)
  return body as T
}

export function listConversations() {
  return request<Conversation[]>('/conversations')
}

export function getConversationMessages(id: number) {
  return request<Message[]>(`/conversations/${id}/messages`)
}

export function sendConversationReply(id: number, text: string, clientRef: string) {
  return request<{ message: Message; notice?: string; repeated?: boolean }>(`/conversations/${id}/reply`, {
    method: 'POST',
    body: JSON.stringify({ text, clientRef }),
  })
}

export function setConversationResolved(id: number, resolved: boolean) {
  return request<{ id: number; resolved: boolean }>(`/conversations/${id}/resolve`, {
    method: 'PATCH',
    body: JSON.stringify({ resolved }),
  })
}
