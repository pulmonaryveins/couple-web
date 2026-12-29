import { expect, test, vi } from 'vitest'
import { handle } from '../../api/relay'
import { memoryStore } from './memoryStore'
import { inviteToQr, newInvite, qrToInvite } from './pairCrypto'
import { channel, createMailbox, joinMailbox, receive, send, type Hello } from './pairing'

test('A shows code, B scans and says hello, A says hello back', async () => {
  const db = memoryStore()
  vi.stubGlobal('fetch', async (_: string, init: RequestInit) => handle(JSON.parse(init.body as string), db))

  const inv = newInvite()
  const a = await channel(inv.mailbox, inv.secret, 'A')
  await createMailbox(a)

  const scanned = qrToInvite(inviteToQr(inv))
  const b = await channel(scanned.mailbox, scanned.secret, 'B')
  await joinMailbox(b)
  await expect(joinMailbox(b)).rejects.toThrow('already used')
  await send(b, { type: 'hello', name: 'Sam', deviceId: 'b1' } satisfies Hello)

  const gotA: Hello[] = []
  expect(await receive<Hello>(a, (m) => { gotA.push(m) })).toBe(1)
  expect(gotA).toEqual([{ type: 'hello', name: 'Sam', deviceId: 'b1' }])
  expect(await receive(a, () => {})).toBe(0)                    // confirmed messages are gone

  await send(a, { type: 'hello', name: 'Mia', deviceId: 'a1' } satisfies Hello)
  const gotB: Hello[] = []
  await receive<Hello>(b, (m) => { gotB.push(m) })
  expect(gotB[0].name).toBe('Mia')

  // Nothing readable sits on the relay.
  await send(a, { type: 'hello', name: 'Mia', deviceId: 'a1' })
  expect(JSON.stringify([...db.data.values()])).not.toContain('Mia')
  vi.unstubAllGlobals()
})

test('a failed apply is not confirmed, so the message comes back', async () => {
  const db = memoryStore()
  vi.stubGlobal('fetch', async (_: string, init: RequestInit) => handle(JSON.parse(init.body as string), db))
  const inv = newInvite()
  const a = await channel(inv.mailbox, inv.secret, 'A')
  const b = await channel(inv.mailbox, inv.secret, 'B')
  await createMailbox(a)
  await joinMailbox(b)
  await send(b, { n: 1 })
  await expect(receive(a, () => { throw new Error('disk full') })).rejects.toThrow('disk full')
  expect(await receive(a, () => {})).toBe(1)
  vi.unstubAllGlobals()
})
