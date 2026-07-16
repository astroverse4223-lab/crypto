import { useEffect, useRef, useState } from 'react'
import { Bot, Send, Square, RefreshCw, Sparkles, User } from 'lucide-react'
import { clsx } from 'clsx'
import { api } from '../lib/api'
import { useSettings } from '../store/settings'
import { PageHeader } from '../components/PageHeader'
import { Card, Spinner } from '../components/ui'
import type { AiMessage, AiStatus } from '@shared/types'

interface ChatMessage extends AiMessage {
  id: string
}

const SUGGESTIONS = [
  'Explain how proof-of-stake works in simple terms',
  'What are the main risks of DeFi lending protocols?',
  'Compare Layer 1 and Layer 2 blockchains',
  'What does "tokenomics" mean and what should I look at?'
]

const uid = (): string => Math.random().toString(36).slice(2)

export default function Assistant(): JSX.Element {
  const { settings, update } = useSettings()
  const [status, setStatus] = useState<AiStatus | null>(null)
  const [checking, setChecking] = useState(true)
  const [model, setModel] = useState(settings.aiModel)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const reqRef = useRef<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  const checkStatus = async (): Promise<void> => {
    setChecking(true)
    const s = await api.ai.status()
    setStatus(s)
    setChecking(false)
    if (s.models.length && !s.models.includes(model)) {
      setModel(s.models[0])
      if (!settings.aiModel) void update({ aiModel: s.models[0] })
    }
  }

  useEffect(() => {
    void checkStatus()
    const unsub = api.on.aiChunk((chunk) => {
      if (chunk.requestId !== reqRef.current) return
      if (chunk.error) {
        setMessages((m) => appendToLast(m, `\n\n⚠️ ${chunk.error}`))
        setStreaming(false)
        reqRef.current = null
        return
      }
      if (chunk.delta) setMessages((m) => appendToLast(m, chunk.delta))
      if (chunk.done) {
        setStreaming(false)
        reqRef.current = null
      }
    })
    return unsub
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages])

  const send = async (text: string): Promise<void> => {
    const content = text.trim()
    if (!content || streaming || !model) return
    const userMsg: ChatMessage = { id: uid(), role: 'user', content }
    const assistantMsg: ChatMessage = { id: uid(), role: 'assistant', content: '' }
    const history = [...messages, userMsg]
    setMessages([...history, assistantMsg])
    setInput('')
    setStreaming(true)
    const requestId = uid()
    reqRef.current = requestId
    await api.ai.chat({
      requestId,
      model,
      messages: history.map(({ role, content }) => ({ role, content }))
    })
  }

  const stop = async (): Promise<void> => {
    if (reqRef.current) await api.ai.cancel(reqRef.current)
    setStreaming(false)
    reqRef.current = null
  }

  if (checking) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner className="h-6 w-6" />
      </div>
    )
  }

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col">
      <PageHeader
        title="AI Research Assistant"
        subtitle="Local & private — powered by Ollama on your machine"
        actions={
          status?.available &&
          status.models.length > 0 && (
            <select value={model} onChange={(e) => { setModel(e.target.value); void update({ aiModel: e.target.value }) }} className="input w-48 cursor-pointer">
              {status.models.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          )
        }
      />

      {!status?.available ? (
        <OllamaSetup status={status} onRetry={checkStatus} />
      ) : status.models.length === 0 ? (
        <Card>
          <p className="text-sm text-text">Ollama is running, but no models are installed.</p>
          <p className="mt-1 text-sm text-muted">
            Pull a model in your terminal, e.g. <code className="rounded bg-surface-3 px-1.5 py-0.5 font-mono text-xs">ollama pull llama3.2</code>, then retry.
          </p>
          <button className="btn-outline mt-3" onClick={checkStatus}>
            <RefreshCw size={16} /> Retry
          </button>
        </Card>
      ) : (
        <>
          <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto pr-1">
            {messages.length === 0 && (
              <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/15 text-accent">
                  <Sparkles size={26} />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-text">Ask about crypto</h2>
                  <p className="text-sm text-muted">Concepts, tokenomics, risks, comparisons — educational only.</p>
                </div>
                <div className="grid max-w-xl grid-cols-1 gap-2 sm:grid-cols-2">
                  {SUGGESTIONS.map((s) => (
                    <button key={s} onClick={() => send(s)} className="card p-3 text-left text-sm text-muted transition-colors hover:border-accent hover:text-text">
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m) => (
              <div key={m.id} className={clsx('flex gap-3', m.role === 'user' && 'flex-row-reverse')}>
                <div className={clsx('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', m.role === 'user' ? 'bg-surface-3 text-text' : 'bg-accent text-accent-fg')}>
                  {m.role === 'user' ? <User size={16} /> : <Bot size={16} />}
                </div>
                <div className={clsx('max-w-[76%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed', m.role === 'user' ? 'bg-accent text-accent-fg' : 'bg-surface-2 text-text')}>
                  <div className="whitespace-pre-wrap">{m.content || (streaming && <span className="text-muted">Thinking…</span>)}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3">
            <div className="flex items-end gap-2">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    void send(input)
                  }
                }}
                placeholder="Ask a question…  (Enter to send, Shift+Enter for newline)"
                rows={1}
                className="input max-h-32 flex-1 resize-none"
              />
              {streaming ? (
                <button className="btn-outline h-10" onClick={stop}>
                  <Square size={16} /> Stop
                </button>
              ) : (
                <button className="btn-primary h-10" onClick={() => send(input)} disabled={!input.trim()}>
                  <Send size={16} />
                </button>
              )}
            </div>
            <p className="mt-2 text-center text-[11px] text-muted">
              AI responses are educational information generated locally, not financial advice.
            </p>
          </div>
        </>
      )}
    </div>
  )
}

function appendToLast(messages: ChatMessage[], delta: string): ChatMessage[] {
  if (!messages.length) return messages
  const copy = [...messages]
  const last = copy[copy.length - 1]
  copy[copy.length - 1] = { ...last, content: last.content + delta }
  return copy
}

function OllamaSetup({ status, onRetry }: { status: AiStatus | null; onRetry: () => void }): JSX.Element {
  return (
    <Card className="max-w-2xl">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-warn/15 text-warn">
          <Bot size={20} />
        </div>
        <div>
          <h2 className="text-sm font-semibold text-text">Ollama not detected</h2>
          <p className="text-xs text-muted">Expected at {status?.host}</p>
        </div>
      </div>
      <ol className="mt-4 space-y-2 text-sm text-muted">
        <li>
          1. Install Ollama from{' '}
          <button className="text-accent hover:underline" onClick={() => api.app.openExternal('https://ollama.com/download')}>
            ollama.com/download
          </button>
        </li>
        <li>2. Pull a model: <code className="rounded bg-surface-3 px-1.5 py-0.5 font-mono text-xs">ollama pull llama3.2</code></li>
        <li>3. Ensure Ollama is running, then retry below.</li>
      </ol>
      <button className="btn-primary mt-4" onClick={onRetry}>
        <RefreshCw size={16} /> Retry connection
      </button>
    </Card>
  )
}
