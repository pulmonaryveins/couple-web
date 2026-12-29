import { expect, test } from 'vitest'
import { answer, breakdown, parseNotes, tidy } from './rules'
import { inYear, nextYearly } from './dates'
import type { Note } from '../types'

test('tidy fixes slang and capitalises', () => {
  expect(tidy('she got annoyed cuz i was late')).toBe('She got annoyed because I was late.')
})

test('parseNotes splits one entry into several notes', () => {
  const got = parseNotes(tidy('we went to a small resto and she loved the ramen, but she got annoyed cuz i was 20 mins late'))
  expect(got.find((n) => /ramen/i.test(n.text))?.feeling).toBe('love')
  expect(got.find((n) => /late/i.test(n.text))?.feeling).toBe('dislike')
})

test('breakdown leaves reaction empty when none is mentioned', () => {
  expect(breakdown('We bought sunflowers today.').reaction).toEqual([])
})

const note = (text: string, feeling: Note['feeling'], source: Note['source'] = 'said'): Note =>
  ({ id: text, text, feeling, source, topic: 'Food', shared: false, rev: 1, createdAt: '', updatedAt: '', photoIds: [] })
const ctx = { obj: 'her', days: [], plans: [], follow: [] }

test('answer never guesses beyond the notes', () => {
  expect(answer('does she like skiing?', [note('Ramen', 'love')], ctx).lines[0]).toMatch(/won't guess/)
})

test('answer to avoid cites notes and flags guesses', () => {
  const a = answer('What should I avoid?', [note('Spicy food', 'dislike', 'guess'), note('Ramen', 'love')], ctx)
  expect(a.noteIds).toEqual(['Spicy food'])
  expect(a.lines.at(-1)).toMatch(/your guess/)
})

test('29 February falls on 28 February in other years', () => {
  expect(inYear(2027, 2, 29).getDate()).toBe(28)
  expect(inYear(2028, 2, 29).getDate()).toBe(29)
  expect(nextYearly(2, 29, new Date(2027, 2, 1)).getFullYear()).toBe(2028)
})
