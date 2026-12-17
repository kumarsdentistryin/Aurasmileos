'use client'

import React, { createContext, useContext, useState, useCallback, useRef } from 'react'
import { useTranslations } from 'next-intl'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
export interface ChatMsg {
  role: 'user' | 'assistant'
  content: string
}

export interface Suggestion {
  title: string
  description: string
  action: string
  urgency: 'normal' | 'warning' | 'critical'
}

export interface Insight {
  id: string
  category: string
  severity: string
  title: string
  description: string
  dismissed: boolean
  actionTaken: boolean
  createdAt: string
}

export interface CommandResult {
  intent: string
  summary?: string
  requiresApproval: boolean
  result: any
}

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------
interface AIContextType {
  // Chat
  chatMessages: ChatMsg[]
  chatLoading: boolean
  sendChat: (
    message: string,
    opts?: { patientId?: string; page?: string; skillName?: string }
  ) => Promise<void>
  clearChat: () => void

  // Commands
  commandLoading: boolean
  executeCommand: (
    command: string,
    opts?: { patientId?: string; page?: string }
  ) => Promise<CommandResult | null>

  // Insights
  insights: Insight[]
  insightsLoading: boolean
  insightsError: 'load' | 'generate' | null
  loadInsights: () => Promise<void>
  dismissInsight: (id: string) => Promise<void>
  generateInsights: () => Promise<void>

  // Suggestions
  suggestions: Suggestion[]
  loadSuggestions: (page: string, patientId?: string) => Promise<void>
}

const AIContext = createContext<AIContextType | null>(null)

/**
 * Convert an API error body into a message that is safe to show a clinic user.
 * The server sanitises its errors, but the client must never render a raw
 * response body: JSON, stack traces and provider/configuration details stay
 * out of the chat even if an upstream layer changes its error shape.
 */
export function safeChatErrorMessage(raw: string, fallback: string): string {
  const text = raw.trim()
  if (!text) return fallback

  let candidate = text
  try {
    const parsed = JSON.parse(text) as { error?: unknown; message?: unknown }
    candidate =
      typeof parsed.error === 'string'
        ? parsed.error
        : typeof parsed.message === 'string'
          ? parsed.message
          : ''
  } catch {
    // Plain-text errors are handled by the safety checks below.
  }

  const looksInternal =
    candidate.length > 240 ||
    /[{}[\]]/.test(candidate) ||
    /(?:api[_-]?key|environment variable|stack trace|provider|openai|openrouter|groq|anthropic)/i.test(
      candidate
    )

  return candidate && !looksInternal ? candidate : fallback
}

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------
export function AIProvider({ children }: { children: React.ReactNode }) {
  const t = useTranslations('ai.provider')
  const [chatMessages, setChatMessages] = useState<ChatMsg[]>([])
  const [chatLoading, setChatLoading] = useState(false)
  const [commandLoading, setCommandLoading] = useState(false)
  const [insights, setInsights] = useState<Insight[]>([])
  const [insightsLoading, setInsightsLoading] = useState(false)
  const [insightsError, setInsightsError] = useState<'load' | 'generate' | null>(null)
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const abortRef = useRef<AbortController | null>(null)

  const sendChat = useCallback(
    async (message: string, opts?: { patientId?: string; page?: string; skillName?: string }) => {
      setChatLoading(true)
      // Abort any previous stream
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller

      const userMsg: ChatMsg = { role: 'user', content: message }
      setChatMessages((prev) => [...prev, userMsg])

      // Optimistic assistant placeholder
      setChatMessages((prev) => [...prev, { role: 'assistant', content: '' }])

      try {
        const body: any = {
          messages: [...chatMessages, userMsg].map((m) => ({ role: m.role, content: m.content })),
          ...(opts?.patientId && { patientId: opts.patientId }),
          ...(opts?.page && { page: opts.page }),
          ...(opts?.skillName && { skillName: opts.skillName }),
        }

        const res = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: controller.signal,
        })

        if (!res.ok || !res.body) {
          const errText = await res.text().catch(() => '')
          setChatMessages((prev) =>
            prev.slice(0, -1).concat({
              role: 'assistant',
              content: safeChatErrorMessage(errText, t('unknownError')),
            })
          )
          return
        }

        const reader = res.body.getReader()
        const decoder = new TextDecoder()
        let accumulated = ''

        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          const chunk = decoder.decode(value, { stream: true })
          for (const line of chunk.split('\n')) {
            if (line.startsWith('data: ')) {
              try {
                const data = JSON.parse(line.slice(6))
                if (data.done) break
                if (data.error) {
                  const message = safeChatErrorMessage(
                    typeof data.error === 'string' ? data.error : JSON.stringify(data),
                    t('unknownError')
                  )
                  accumulated = accumulated || message
                  setChatMessages((prev) => {
                    const next = [...prev]
                    next[next.length - 1] = { role: 'assistant', content: accumulated }
                    return next
                  })
                  break
                }
                if (data.text) {
                  accumulated += data.text
                  // Update the last (assistant) message in place
                  setChatMessages((prev) => {
                    const next = [...prev]
                    next[next.length - 1] = { role: 'assistant', content: accumulated }
                    return next
                  })
                }
              } catch {
                // ignore malformed
              }
            }
          }
        }
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return
        setChatMessages((prev) =>
          prev.slice(0, -1).concat({ role: 'assistant', content: t('connectionError') })
        )
      } finally {
        setChatLoading(false)
      }
    },
    [chatMessages, t]
  )

  const clearChat = useCallback(() => {
    abortRef.current?.abort()
    setChatMessages([])
  }, [])

  const executeCommand = useCallback(
    async (
      command: string,
      opts?: { patientId?: string; page?: string }
    ): Promise<CommandResult | null> => {
      setCommandLoading(true)
      try {
        const res = await fetch('/api/ai/command', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ command, ...opts }),
        })
        if (!res.ok) return null
        return await res.json()
      } catch {
        return null
      } finally {
        setCommandLoading(false)
      }
    },
    []
  )

  const loadInsights = useCallback(async () => {
    setInsightsLoading(true)
    setInsightsError(null)
    try {
      const res = await fetch('/api/ai/insights')
      if (!res.ok) throw new Error(`Insight request failed with status ${res.status}`)
      const data = await res.json()
      setInsights(data.insights || [])
    } catch (error) {
      console.error('Failed to load AI insights:', error)
      setInsightsError('load')
    } finally {
      setInsightsLoading(false)
    }
  }, [])

  const dismissInsight = useCallback(async (id: string) => {
    try {
      await fetch('/api/ai/insights', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, dismissed: true }),
      })
      setInsights((prev) => prev.filter((i) => i.id !== id))
    } catch {
      // silent
    }
  }, [])

  const generateInsights = useCallback(async () => {
    setInsightsLoading(true)
    setInsightsError(null)
    try {
      const res = await fetch('/api/ai/insights', { method: 'POST' })
      if (!res.ok) throw new Error(`Insight generation failed with status ${res.status}`)
      const data = await res.json()
      setInsights((prev) => [...(data.insights || []), ...prev])
    } catch (error) {
      console.error('Failed to generate AI insights:', error)
      setInsightsError('generate')
    } finally {
      setInsightsLoading(false)
    }
  }, [])

  const loadSuggestions = useCallback(async (page: string, patientId?: string) => {
    try {
      const params = new URLSearchParams({ page })
      if (patientId) params.set('patientId', patientId)
      const res = await fetch(`/api/ai/suggestions?${params}`)
      if (res.ok) {
        const data = await res.json()
        setSuggestions(data.suggestions || [])
      }
    } catch {
      // silent
    }
  }, [])

  return (
    <AIContext.Provider
      value={{
        chatMessages,
        chatLoading,
        sendChat,
        clearChat,
        commandLoading,
        executeCommand,
        insights,
        insightsLoading,
        insightsError,
        loadInsights,
        dismissInsight,
        generateInsights,
        suggestions,
        loadSuggestions,
      }}
    >
      {children}
    </AIContext.Provider>
  )
}

export function useAI() {
  const ctx = useContext(AIContext)
  if (!ctx) throw new Error('useAI must be used inside <AIProvider>')
  return ctx
}
