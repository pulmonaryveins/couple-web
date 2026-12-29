import { expect, test } from 'vitest'
import { deriveKeys, inviteToQr, newInvite, open, qrToInvite, seal } from './pairCrypto'

test('invite survives the QR round trip and expires', () => {
  const inv = newInvite(1_000_000)
  const back = qrToInvite(inviteToQr(inv), 1_000_000)
  expect(back.mailbox).toBe(inv.mailbox)
  expect(back.secret).toBe(inv.secret)
  expect(() => qrToInvite(inviteToQr(inv), inv.expires + 1000)).toThrow(/expired/)
  expect(() => qrToInvite('https://example.com')).toThrow(/isn't a pairing code/)
})

test('both phones derive the same keys from the code', async () => {
  const inv = newInvite()
  const a = await deriveKeys(inv.mailbox, inv.secret)
  const b = await deriveKeys(inv.mailbox, inv.secret)
  expect(a.token).toBe(b.token)
  const env = await seal(a, inv.mailbox, 'phoneA', { text: 'Iced matcha, less sweet' })
  expect(await open(b, inv.mailbox, env)).toEqual({ text: 'Iced matcha, less sweet' })
})

test('the relay never sees readable text (rule 7)', async () => {
  const inv = newInvite()
  const k = await deriveKeys(inv.mailbox, inv.secret)
  const env = await seal(k, inv.mailbox, 'phoneA', { text: 'Iced matcha, less sweet' })
  expect(JSON.stringify(env)).not.toMatch(/matcha|Iced/)
})

test('a changed, moved or relabelled message is refused', async () => {
  const inv = newInvite()
  const k = await deriveKeys(inv.mailbox, inv.secret)
  const env = await seal(k, inv.mailbox, 'phoneA', { n: 1 })
  await expect(open(k, inv.mailbox, { ...env, from: 'phoneB' })).rejects.toThrow()
  await expect(open(k, 'another-mailbox', env)).rejects.toThrow()
  const other = await deriveKeys(newInvite().mailbox, newInvite().secret)
  await expect(open(other, inv.mailbox, env)).rejects.toThrow()
})
