import { expect, test } from 'vitest'
import type { ImportantDay, Note, PlannedDate } from '../types'
import { parseIncoming, photoIdsOf, toSnapshot } from './sync'

const t = '2026-12-29T10:00:00.000Z'
const own = { rev: 2, createdAt: t, updatedAt: t }
const notes: Note[] = [
  { id: 'n1', ...own, shared: true, text: 'Loves ramen', feeling: 'love', topic: 'Food', source: 'guess', entryId: 'e1', happenedOn: '2026-12-20', photoIds: ['p1'] },
  { id: 'n2', ...own, shared: false, text: 'Secret gift idea', feeling: 'like', topic: 'Other', source: 'said', photoIds: ['p2'] },
]
const plans: PlannedDate[] = [
  { id: 'd1', ...own, shared: true, title: 'Dinner', date: '2027-01-02', time: '19:00', photoIds: [] },
  { id: 'd2', ...own, shared: false, title: 'Surprise trip', date: '2027-02-14', photoIds: ['p3'] },
]
const days: ImportantDay[] = [{ id: 'y1', ...own, shared: true, title: 'Birthday', month: 2, day: 29, photoIds: [] }]

test('only shared items go, with only the named fields (rules 1 and 2)', () => {
  const s = toSnapshot(notes, plans, days, { name: 'Mia', status: 'Free tonight', photoId: 'me' })
  const text = JSON.stringify(s)
  for (const secret of ['Secret gift idea', 'Surprise trip', 'p2', 'p3', 'guess', 'e1', 'source', 'entryId', 'happenedOn', 'createdAt', 'shared']) expect(text).not.toContain(secret)
  expect(s.notes).toEqual([{ id: 'n1', rev: 2, text: 'Loves ramen', feeling: 'love', topic: 'Food', photoIds: ['p1'], updatedAt: t }])
  expect(s.plans.map((p) => p.id)).toEqual(['d1'])
  expect(s.days.map((d) => d.id)).toEqual(['y1'])
  expect(photoIdsOf(s).sort()).toEqual(['me', 'p1'])
})

test('a banner photo is sent with its note, and only when the note is shared', () => {
  const s = toSnapshot([{ ...notes[0], banner: 'photo:b1' }, { ...notes[1], banner: 'photo:b2' }], [], [], { name: 'Mia' })
  expect(photoIdsOf(s).sort()).toEqual(['b1', 'p1'])
  expect(parseIncoming({ type: 'snap', seq: 1, ...JSON.parse(JSON.stringify(s)) })).toBeTruthy()
})

test('your buddy goes along, but nothing else from settings', () => {
  const buddy = { kind: 'pip', hat: 'cap', aiAccessCode: 'secret' } as const
  const s = JSON.parse(JSON.stringify(toSnapshot([], [], [], { name: 'Mia' }, buddy)))
  expect(s.profile.buddy).toEqual({ kind: 'pip', hat: 'cap' })
  expect(parseIncoming({ type: 'snap', seq: 1, ...s })).toBeTruthy()
  expect(() => parseIncoming({ type: 'snap', seq: 1, ...s, profile: { name: 'Mia', buddy: { kind: 'dragon' } } })).toThrow()
})

test('incoming snapshot with any extra field is refused', () => {
  const snap = { type: 'snap', seq: 1, ...JSON.parse(JSON.stringify(toSnapshot(notes, plans, days, { name: 'Mia' }))) }
  expect(parseIncoming(snap)).toBeTruthy()
  const sneaky = structuredClone(snap)
  sneaky.notes[0].source = 'guess'
  expect(() => parseIncoming(sneaky)).toThrow()
  expect(() => parseIncoming({ ...snap, story: 'x' })).toThrow()
  expect(parseIncoming({ type: 'hello', name: 'x', deviceId: 'y' })).toBeNull()
})
