import type { Breakdown } from '../types'
import { breakdown, parseNotes, tidy, type Learned } from './rules'

export interface Improved { cleaned: string; breakdown: Breakdown; notes: Learned[]; usedAi: boolean }

/** Rule-based clean-up. Always works offline. */
export function improveWithRules(raw: string): Improved {
  const cleaned = tidy(raw)
  return { cleaned, breakdown: breakdown(cleaned), notes: parseNotes(cleaned), usedAi: false }
}
