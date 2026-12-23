import { createHmac, timingSafeEqual } from 'crypto'

// Firma de los avisos de Mercado Pago (header x-signature: "ts=...,v1=...").
// Manifiesto según la documentación de MP: "id:<data.id>;request-id:<x-request-id>;ts:<ts>;"
// Las partes que no vienen se omiten del manifiesto.

const MAX_AGE_SECONDS = 5 * 60

export function parseSignatureHeader(header: string | null): { ts: string; v1: string } | null {
  if (!header) return null
  let ts = ''
  let v1 = ''
  for (const part of header.split(',')) {
    const [key, value] = part.split('=', 2).map(s => s?.trim())
    if (key === 'ts' && value) ts = value
    if (key === 'v1' && value) v1 = value
  }
  return ts && v1 ? { ts, v1 } : null
}

export function buildManifest(dataId: string | null, requestId: string | null, ts: string): string {
  let manifest = ''
  // MP pide el id en minúsculas cuando es alfanumérico
  if (dataId) manifest += `id:${dataId.toLowerCase()};`
  if (requestId) manifest += `request-id:${requestId};`
  manifest += `ts:${ts};`
  return manifest
}

export function verifyMercadoPagoSignature(opts: {
  secret: string
  signatureHeader: string | null
  requestId: string | null
  dataId: string | null
  nowSeconds?: number
}): boolean {
  const parsed = parseSignatureHeader(opts.signatureHeader)
  if (!parsed) return false

  // ts viene en milisegundos o segundos según la versión; rechazar avisos viejos (anti-replay)
  const tsNum = Number(parsed.ts)
  if (!Number.isFinite(tsNum)) return false
  const tsSeconds = tsNum > 1e12 ? Math.floor(tsNum / 1000) : tsNum
  const now = opts.nowSeconds ?? Math.floor(Date.now() / 1000)
  if (Math.abs(now - tsSeconds) > MAX_AGE_SECONDS) return false

  const expected = createHmac('sha256', opts.secret)
    .update(buildManifest(opts.dataId, opts.requestId, parsed.ts))
    .digest('hex')

  const a = Buffer.from(expected, 'utf8')
  const b = Buffer.from(parsed.v1, 'utf8')
  return a.length === b.length && timingSafeEqual(a, b)
}

// Tipos de aviso que cambian el estado de una suscripción
export const PREAPPROVAL_TOPICS = new Set(['subscription_preapproval', 'preapproval'])
