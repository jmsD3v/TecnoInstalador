import { describe, it, expect } from 'vitest'
import { escapeHtml } from '@/lib/utils'
import { sanitizeSearchTerm } from '@/lib/installer-public'

describe('escapeHtml', () => {
  it('escapa etiquetas y comillas', () => {
    expect(escapeHtml('<a href="x">hola</a>')).toBe('&lt;a href=&quot;x&quot;&gt;hola&lt;/a&gt;')
  })
  it('devuelve vacío para null', () => {
    expect(escapeHtml(null)).toBe('')
  })
})

describe('sanitizeSearchTerm', () => {
  it('saca caracteres que alteran el filtro .or()', () => {
    expect(sanitizeSearchTerm('juan,is_active.eq.false')).toBe('juan is_active eq false')
  })
  it('limita el largo', () => {
    expect(sanitizeSearchTerm('a'.repeat(200))).toHaveLength(80)
  })
})
