import { asDate } from './identity.ts'

type ImportedMessage = { conversationId: string | number; sender: string; body: string; messageType: string; at: string | number | Date }

export function sameImportedMessage(existing: ImportedMessage, candidate: ImportedMessage): boolean {
  return String(existing.conversationId) === String(candidate.conversationId)
    && existing.sender === candidate.sender
    && existing.body === candidate.body
    && existing.messageType === candidate.messageType
    && asDate(existing.at instanceof Date ? existing.at.getTime() : existing.at).getTime() === asDate(candidate.at instanceof Date ? candidate.at.getTime() : candidate.at).getTime()
}
