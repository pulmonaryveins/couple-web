import { expect, test } from 'vitest'
import { decryptJson, encryptJson } from './backup'

test('backup encryption round-trips and hides the content', async () => {
  const data = { notes: [{ id: '1', text: 'Iced matcha, less sweet' }] }
  const file = await encryptJson(data, 'correct horse')
  expect(file).not.toContain('matcha')
  expect(await decryptJson(file, 'correct horse')).toEqual(data)
}, 20_000)   // deliberately slow key derivation

test('wrong password and foreign files are refused', async () => {
  const file = await encryptJson({ a: 1 }, 'right')
  await expect(decryptJson(file, 'wrong')).rejects.toThrow(/Wrong password/)
  await expect(decryptJson('{"hello":1}', 'right')).rejects.toThrow(/isn't a backup/)
}, 20_000)
