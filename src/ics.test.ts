import { expect, test } from 'vitest'
import { buildIcs } from './ics'

const now = new Date('2026-12-29T10:00:00Z')

test('timed event with alert, crossing midnight', () => {
  const ics = buildIcs({ uid: 'a', title: 'Dinner, ramen; late', date: '2026-12-31', time: '23:00', durationMinutes: 120, alertMinutesBefore: 60, now })
  expect(ics).toContain('DTSTART:20261231T230000\r\n')
  expect(ics).toContain('DTEND:20270101T010000\r\n')
  expect(ics).toContain('SUMMARY:Dinner\\, ramen\\; late\r\n')
  expect(ics).toContain('TRIGGER:-PT60M\r\n')
  expect(ics).toContain('DTSTAMP:20261229T100000Z\r\n')
})

test('all-day event ends next day, no alarm when not asked', () => {
  const ics = buildIcs({ uid: 'b', title: 'Anniversary', date: '2028-02-28', now })
  expect(ics).toContain('DTSTART;VALUE=DATE:20280228\r\n')
  expect(ics).toContain('DTEND;VALUE=DATE:20280229\r\n')
  expect(ics).not.toContain('VALARM')
  expect(ics).not.toContain('RRULE')
})

test('important days repeat every year', () => {
  expect(buildIcs({ uid: 'c', title: 'Birthday', date: '2027-03-14', yearly: true, now })).toContain('RRULE:FREQ=YEARLY\r\n')
})
