import type { Breakdown, Settings } from '../types'
import { breakdown, parseNotes, tidy, type Learned } from './rules'

export interface Improved { cleaned: string; breakdown: Breakdown; notes: Learned[]; usedAi: boolean; aiError?: string }

/** Rule-based clean-up. Always works offline. */
export function improveWithRules(raw: string): Improved {
  const cleaned = tidy(raw)
  return { cleaned, breakdown: breakdown(cleaned), notes: parseNotes(cleaned), usedAi: false }
}

export async function callAi<T>(code: string, body: object): Promise<T> {
  const res = await fetch('/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-access-code': code },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(55_000),   // the server may try two models, twice
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error ?? `AI returned ${res.status}`)
  return data as T
}

export const aiReady = (s: Settings) => s.aiEnabled && !!s.aiAccessCode && navigator.onLine

/** Gemini when AI is on and reachable, otherwise the rules. The server has already checked the output's shape. */
export async function improve(raw: string, s: Settings): Promise<Improved> {
  if (!aiReady(s)) return improveWithRules(raw)
  try {
    const r = await callAi<Omit<Improved, 'usedAi'>>(s.aiAccessCode!, { text: raw })
    if (!r.notes.length) return { ...improveWithRules(raw), cleaned: r.cleaned, breakdown: r.breakdown, usedAi: true }
    return { cleaned: r.cleaned, breakdown: r.breakdown, notes: r.notes, usedAi: true }
  } catch (e) {
    return { ...improveWithRules(raw), aiError: e instanceof Error ? e.message : 'AI failed' }
  }
}
