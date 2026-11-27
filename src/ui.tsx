import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ApiError, Conversation, getConversationMessages, listConversations, Message, sendConversationReply, setConversationResolved } from './api'

const when = (value: string | null) => value ? new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', month: 'short', day: 'numeric' }).format(new Date(value)) : ''
const statuses: Record<string, string> = { sending: 'Sending…', queued: 'Accepted by Sendlark · delivery pending', sent: 'Sent by Sendlark · delivery pending', delivered: 'Delivered', read: 'Read', failed: 'Failed', unknown: 'Status unknown · check before retrying' }
const errorText = (error: unknown, fallback: string) => error instanceof ApiError || error instanceof Error ? error.message : fallback

export function Inbox() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [selected, setSelected] = useState<number | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [filter, setFilter] = useState<'all' | 'waiting'>('all')
  const [listLoading, setListLoading] = useState(true)
  const [threadLoading, setThreadLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [retryRef, setRetryRef] = useState<string | null>(null)
  const requestId = useRef(0)
  const selectedConversation = conversations.find((c) => c.id === selected) ?? null
  const visibleConversations = useMemo(() => filter === 'waiting' ? conversations.filter((c) => c.waiting) : conversations, [conversations, filter])
  const waitingCount = conversations.filter((c) => c.waiting).length
  const hasRecentCustomerMessage = useMemo(() => !!selectedConversation?.last_customer_message_at && Date.now() - new Date(selectedConversation.last_customer_message_at).getTime() <= 24 * 60 * 60 * 1000, [selectedConversation])

  const loadList = useCallback(async (showLoading = false) => {
    if (showLoading) setListLoading(true)
    try { setConversations(await listConversations()); setError('') }
    catch (e) { setError(errorText(e, 'Could not load inbox.')) }
    finally { if (showLoading) setListLoading(false) }
  }, [])

  const loadThread = useCallback(async (id: number) => {
    const request = ++requestId.current
    setThreadLoading(true)
    try { const next = await getConversationMessages(id); if (request === requestId.current) setMessages(next) }
    catch (e) { if (request === requestId.current) setError(errorText(e, 'Could not load this conversation.')) }
    finally { if (request === requestId.current) setThreadLoading(false) }
  }, [])

  useEffect(() => { void loadList(true); const timer = window.setInterval(() => { void loadList() }, 5000); return () => window.clearInterval(timer) }, [loadList])
  useEffect(() => { if (selected !== null) void loadThread(selected); else { setMessages([]); setThreadLoading(false) } }, [selected, loadThread])
  useEffect(() => {
    if (selected === null) return
    const timer = window.setInterval(() => { void loadThread(selected) }, 5000)
    return () => window.clearInterval(timer)
  }, [selected, loadThread])

  async function refreshInbox() { setRefreshing(true); await loadList(); if (selected !== null) await loadThread(selected); setRefreshing(false) }

  async function send() {
    if (!selected || !draft.trim() || busy || !selectedConversation) return
    setBusy(true); setError('')
    const text = draft.trim(); const clientRef = retryRef ?? `kerbwise-${selected}-${crypto.randomUUID()}`; setRetryRef(clientRef)
    try { const result = await sendConversationReply(selected, text, clientRef); setDraft(''); setRetryRef(null); setMessages((current) => current.some((message) => message.id === result.message.id) ? current : [...current, result.message]); await loadList() }
    catch (e) { setError(errorText(e, 'The reply was not confirmed. Retry using the same draft.')); if (e instanceof Error && /window|destination|1,000|retry key/i.test(e.message)) setRetryRef(null) }
    finally { setBusy(false) }
  }

  async function setResolved(resolved: boolean) {
    if (selected === null) return
    setError('')
    try { await setConversationResolved(selected, resolved); setConversations((current) => current.map((c) => c.id === selected ? { ...c, resolved, waiting: resolved ? false : c.waiting } : c)); await loadList() }
    catch (e) { setError(errorText(e, 'Could not update conversation status.')) }
  }

  return <main className="shell">
    <aside className="sidebar">
      <header className="brand"><div className="brand-mark">k</div><div><strong>kerbwise</strong><small>FERN & THISTLE</small></div><span className={`online ${error ? 'offline' : ''}`} title={error ? 'Inbox connection issue' : 'Inbox connected'} /></header>
      <div className="list-title"><div><h1>Inbox</h1><span>{conversations.length} conversations</span></div><button className="icon-button" onClick={() => void refreshInbox()} aria-label="Refresh inbox" disabled={refreshing}>{refreshing ? '…' : '↻'}</button></div>
      <div className="filters"><button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>All <span>{conversations.length}</span></button><button className={filter === 'waiting' ? 'active' : ''} onClick={() => setFilter('waiting')}>Waiting <span>{waitingCount}</span></button></div>
      <div className="conversation-list" aria-live="polite">
        {listLoading ? <p className="empty-list">Loading conversations…</p> : visibleConversations.map((c) => <button className={`conversation ${selected === c.id ? 'selected' : ''}`} key={c.id} onClick={() => { setSelected(c.id); setError('') }}>
          <span className={`avatar ${c.channel}`}>{(c.customer_name || c.phone || c.email || '?').trim().slice(0, 1).toUpperCase()}</span><span className="conversation-copy"><span className="conversation-top"><strong>{c.customer_name || c.phone || c.email || 'Unknown customer'}</strong><time>{when(c.last_message_at)}</time></span><span className="preview">{c.last_sender === 'staff' ? 'You: ' : ''}{c.preview || 'No messages yet'}</span><span className="conversation-tags"><span className={`channel-tag ${c.channel}`}>{c.channel === 'web' ? 'WEB CHAT' : 'WHATSAPP'}</span>{c.resolved && <span className="resolved-tag">RESOLVED</span>}</span></span>{c.waiting && <span className="new-dot" title="Waiting for the shop" />}
        </button>)}
        {!listLoading && error && !selected && <p className="empty-list error-text" role="alert">{error}</p>}
        {!listLoading && !visibleConversations.length && <p className="empty-list">{filter === 'waiting' ? 'No conversations are waiting for the shop.' : 'No conversations yet. New customer messages appear here.'}</p>}
      </div>
      <footer className="profile"><span className="avatar staff-avatar">S</span><span><strong>Shop staff</strong><small>Fern & Thistle</small></span><span className="presence">●</span></footer>
    </aside>
    <section className="thread-panel">
      {selectedConversation ? <>
        <header className="thread-header"><span className={`avatar ${selectedConversation.channel}`}>{(selectedConversation.customer_name || selectedConversation.phone || selectedConversation.email || '?').trim().slice(0,1).toUpperCase()}</span><div className="thread-person"><strong>{selectedConversation.customer_name || 'Customer'}</strong><span>{selectedConversation.phone || selectedConversation.email || 'Contact details unavailable'} · {selectedConversation.channel === 'web' ? 'Website chat' : 'WhatsApp'}</span></div><span className={`state-pill ${selectedConversation.resolved ? 'closed' : ''}`}>{selectedConversation.resolved ? 'Resolved' : 'Open'}</span><button className="resolve-button" onClick={() => void setResolved(!selectedConversation.resolved)}>{selectedConversation.resolved ? 'Reopen' : 'Resolve'}</button></header>
        <div className="thread-body" aria-live="polite">{threadLoading ? <div className="empty-thread">Loading messages…</div> : messages.map((m) => <article className={`message-row ${m.sender === 'customer' ? 'incoming' : 'outgoing'}`} key={m.id}><div className="message-content">{m.sender === 'staff' && <span className="sender-label">{m.sender_name || 'Shop staff'}</span>}<div className="bubble">{m.message_type === 'image' ? <><span className="image-icon">▧</span> Image attachment{m.body ? `: ${m.body}` : ''}</> : m.body}</div><div className="message-meta"><time>{when(m.created_at)}</time>{m.sender === 'staff' && (m.provider_id || ['sending','failed','unknown'].includes(m.status)) && <span className={`delivery ${m.status}`}>{statuses[m.status] || m.status}</span>}{m.error && <span className="delivery failed">{m.error}</span>}</div></div></article>)}{!threadLoading && !messages.length && <div className="empty-thread">No messages in this conversation.</div>}</div>
        <div className="composer-wrap">{!hasRecentCustomerMessage && selectedConversation.channel === 'whatsapp' && <div className="warning">The last customer message was over 24 hours ago. Free-text replies are blocked until an approved template is available.</div>}{selectedConversation.channel === 'web' && <div className="warning">Website replies are not connected to this WhatsApp provider.</div>}{error && <div className="error-banner" role="alert">{error}</div>}<div className="composer"><textarea value={draft} onChange={(e) => { if (retryRef && e.target.value !== draft) setRetryRef(null); setDraft(e.target.value) }} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send() } }} placeholder="Write a reply… (Enter to send, Shift+Enter for a new line)" maxLength={1000} disabled={selectedConversation.channel !== 'whatsapp' || !hasRecentCustomerMessage || busy}/><button onClick={() => void send()} disabled={!draft.trim() || busy || selectedConversation.channel !== 'whatsapp' || !hasRecentCustomerMessage}>{busy ? 'Sending…' : 'Send'} <span>↗</span></button></div><div className="composer-foot"><span>Replies go to WhatsApp</span><span>{draft.length}/1000</span></div></div>
      </> : <div className="welcome"><div className="welcome-icon">✳</div><h2>Your shared inbox</h2><p>{listLoading ? 'Loading conversations…' : 'Select a conversation to read and reply. Customer messages waiting for the shop appear at the top.'}</p></div>}
    </section>
  </main>
}
