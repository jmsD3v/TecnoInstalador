import { describe, it, expect } from 'vitest'
import { getPasswordErrors, getPasswordStrength, getPasswordChecks, translateAuthPasswordError } from '@/lib/password'

describe('getPasswordErrors', () => {
  it('returns no errors for a valid password', () => {
    expect(getPasswordErrors('Instalador#24')).toEqual([])
  })
  it('lists every missing rule in Spanish', () => {
    expect(getPasswordErrors('abc')).toHaveLength(4)
  })
  it('accepts accented uppercase letters', () => {
    expect(getPasswordErrors('Ñandú#2026')).toEqual([])
  })
  it('rejects passwords over 72 bytes', () => {
    expect(getPasswordErrors('A1!' + 'a'.repeat(70)).length).toBeGreaterThan(0)
  })
})

describe('getPasswordStrength', () => {
  it('goes from empty to red, yellow and green as rules are met', () => {
    expect(getPasswordStrength('')).toBe(0)
    expect(getPasswordStrength('abc')).toBe(1)
    expect(getPasswordStrength('Clave2026')).toBe(2)
    expect(getPasswordStrength('Clave#24')).toBe(3)
  })
})

describe('getPasswordChecks', () => {
  it('marks each rule as it is met', () => {
    expect(getPasswordChecks('Clave2026').map(c => c.ok)).toEqual([true, true, true, false])
  })
})

describe('translateAuthPasswordError', () => {
  it('translates Supabase weak password errors', () => {
    expect(translateAuthPasswordError('Password should be at least 8 characters.')).toContain('no es segura')
  })
  it('leaves unrelated errors untouched', () => {
    expect(translateAuthPasswordError('User already registered')).toBe('User already registered')
  })
})
