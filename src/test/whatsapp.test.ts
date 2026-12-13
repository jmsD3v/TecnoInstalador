import { describe, it, expect } from 'vitest'
import { normalizeArWhatsapp, buildWhatsAppUrl } from '@/lib/utils'

describe('normalizeArWhatsapp', () => {
  it.each([
    ['3731519245', '5493731519245'],
    ['3731 15 551351', '5493731551351'],
    ['03731551351', '5493731551351'],
    ['543731551351', '5493731551351'],
    ['5493731551351', '5493731551351'],
    ['+54 9 3731 551351', '5493731551351'],
    ['11 15 1234 5678', '5491112345678'],
    ['0054 9 11 1234 5678', '5491112345678'],
  ])('%s -> %s', (input, expected) => {
    expect(normalizeArWhatsapp(input)).toBe(expected)
  })

  it('deja los números de otros países como dígitos', () => {
    expect(normalizeArWhatsapp('+1 415 555 1234')).toBe('14155551234')
  })
})

describe('buildWhatsAppUrl', () => {
  it('arma el link con el número normalizado', () => {
    expect(buildWhatsAppUrl('3731519245', 'Hola')).toBe('https://wa.me/5493731519245?text=Hola')
  })
})
