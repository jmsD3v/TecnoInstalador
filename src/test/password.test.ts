import { describe, it, expect } from 'vitest'
import { getPasswordErrors, getPasswordStrength, translateAuthPasswordError } from '@/lib/password'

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
  it('is 0 when empty, 1 when invalid, 2 when valid, 3 when long', () => {
    expect(getPasswordStrength('')).toBe(0)
    expect(getPasswordStrength('abc')).toBe(1)
    expect(getPasswordStrength('Clave#24')).toBe(2)
    expect(getPasswordStrength('ClaveLarga#2026')).toBe(3)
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
