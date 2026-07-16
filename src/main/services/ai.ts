import { settingsRepo } from '../database/repositories/settings'
import { log } from '../lib/logger'
import type { AiChatRequest, AiStatus } from '@shared/types'

const activeRequests = new Map<string, AbortController>()

function host(): string {
  return settingsRepo.get().aiHost || 'http://127.0.0.1:11434'
}

export const SYSTEM_PROMPT =
  'You are Nexus Assistant, a knowledgeable, neutral cryptocurrency research assistant embedded in a desktop app. ' +
  'Explain blockchain concepts, tokenomics, project comparisons, and risks clearly and concisely. ' +
  'Always be educational and objective. You are NOT a financial advisor: never tell the user to buy, sell, or hold, ' +
  'and never predict prices. When relevant, remind the user that this is educational information, not financial advice.'

export async function getStatus(): Promise<AiStatus> {
  const h = host()
  try {
    const res = await fetch(`${h}/api/tags`, { signal: AbortSignal.timeout(4000) })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = (await res.json()) as { models?: { name: string }[] }
    return { available: true, host: h, models: (data.models ?? []).map((m) => m.name) }
  } catch (err) {
    return { available: false, host: h, models: [], error: (err as Error).message }
  }
}

/**
 * Stream a chat completion from Ollama, invoking onChunk for each delta.
 * Resolves when the stream completes or errors (error is delivered via onChunk).
 */
export async function chat(
  req: AiChatRequest,
  onChunk: (delta: string, done: boolean, error?: string) => void
): Promise<void> {
  const controller = new AbortController()
  activeRequests.set(req.requestId, controller)
  const h = host()

  const messages = req.messages.some((m) => m.role === 'system')
    ? req.messages
    : [{ role: 'system' as const, content: SYSTEM_PROMPT }, ...req.messages]

  try {
    const res = await fetch(`${h}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: req.model, messages, stream: true }),
      signal: controller.signal
    })
    if (!res.ok || !res.body) {
      const text = await res.text().catch(() => '')
      throw new Error(`Ollama HTTP ${res.status}${text ? ` — ${text.slice(0, 160)}` : ''}`)
    }

    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed) continue
        try {
          const json = JSON.parse(trimmed) as {
            message?: { content?: string }
            done?: boolean
            error?: string
          }
          if (json.error) {
            onChunk('', true, json.error)
            return
          }
          const delta = json.message?.content ?? ''
          if (delta) onChunk(delta, false)
          if (json.done) {
            onChunk('', true)
            return
          }
        } catch {
          /* ignore partial/invalid line */
        }
      }
    }
    onChunk('', true)
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      onChunk('', true)
    } else {
      log.warn('ai.chat failed:', (err as Error).message)
      onChunk('', true, (err as Error).message)
    }
  } finally {
    activeRequests.delete(req.requestId)
  }
}

export function cancel(requestId: string): void {
  activeRequests.get(requestId)?.abort()
  activeRequests.delete(requestId)
}
