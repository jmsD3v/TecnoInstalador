import { describe, it, expect } from 'vitest'
import { createHmac } from 'crypto'
import { buildManifest, parseSignatureHeader, verifyMercadoPagoSignature } from '@/lib/mp-webhook'

const SECRET = 'test-secret'
const NOW = 1_797_000_000

function sign(dataId: string | null, requestId: string | null, ts: string) {
  const v1 = createHmac('sha256', SECRET).update(buildManifest(dataId, requestId, ts)).digest('hex')
  return `ts=${ts},v1=${v1}`
}

describe('parseSignatureHeader', () => {
  it('reads ts and v1', () => {
    expect(parseSignatureHeader('ts=123,v1=abc')).toEqual({ ts: '123', v1: 'abc' })
  })
  it('returns null when parts are missing', () => {
    expect(parseSignatureHeader('ts=123')).toBeNull()
    expect(parseSignatureHeader(null)).toBeNull()
  })
})

describe('buildManifest', () => {
  it('lowercases the id and skips missing parts', () => {
    expect(buildManifest('ABC123', 'req-1', '10')).toBe('id:abc123;request-id:req-1;ts:10;')
    expect(buildManifest(null, null, '10')).toBe('ts:10;')
  })
})

describe('verifyMercadoPagoSignature', () => {
  it('accepts a valid signature', () => {
    const header = sign('2c938084', 'req-1', String(NOW))
    expect(verifyMercadoPagoSignature({ secret: SECRET, signatureHeader: header, requestId: 'req-1', dataId: '2c938084', nowSeconds: NOW })).toBe(true)
  })
  it('accepts ts in milliseconds', () => {
    const ts = String(NOW * 1000)
    const header = sign('2c938084', 'req-1', ts)
    expect(verifyMercadoPagoSignature({ secret: SECRET, signatureHeader: header, requestId: 'req-1', dataId: '2c938084', nowSeconds: NOW })).toBe(true)
  })
  it('rejects a tampered id', () => {
    const header = sign('2c938084', 'req-1', String(NOW))
    expect(verifyMercadoPagoSignature({ secret: SECRET, signatureHeader: header, requestId: 'req-1', dataId: 'otro', nowSeconds: NOW })).toBe(false)
  })
  it('rejects the wrong secret', () => {
    const header = sign('2c938084', 'req-1', String(NOW))
    expect(verifyMercadoPagoSignature({ secret: 'otra', signatureHeader: header, requestId: 'req-1', dataId: '2c938084', nowSeconds: NOW })).toBe(false)
  })
  it('rejects old notifications', () => {
    const header = sign('2c938084', 'req-1', String(NOW - 3600))
    expect(verifyMercadoPagoSignature({ secret: SECRET, signatureHeader: header, requestId: 'req-1', dataId: '2c938084', nowSeconds: NOW })).toBe(false)
  })
  it('rejects a missing header', () => {
    expect(verifyMercadoPagoSignature({ secret: SECRET, signatureHeader: null, requestId: null, dataId: null, nowSeconds: NOW })).toBe(false)
  })
})
