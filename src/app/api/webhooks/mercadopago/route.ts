import { NextRequest, NextResponse } from 'next/server'
import { PreApproval } from 'mercadopago'
import { createServiceRoleClient } from '@/lib/supabase/service'
import { getMPClient } from '@/lib/mercadopago'
import { verifyMercadoPagoSignature, PREAPPROVAL_TOPICS } from '@/lib/mp-webhook'
import { applySubscriptionStatus } from '@/lib/subscription-sync'

export const runtime = 'nodejs'

// Aviso de Mercado Pago cuando una suscripción cambia (se autoriza, se pausa o se cancela).
// Activa el plan al instante; el cron diario queda como respaldo.
// No confiamos en el contenido del aviso: con el id volvemos a consultar a MP.
export async function POST(req: NextRequest) {
  const secret = process.env.MP_WEBHOOK_SECRET
  if (!secret) {
    console.error('[mp-webhook] MP_WEBHOOK_SECRET no configurado')
    return NextResponse.json({ error: 'Webhook not configured' }, { status: 503 })
  }

  const url = req.nextUrl
  const body = await req.json().catch(() => ({} as Record<string, unknown>))
  const bodyData = (body as { data?: { id?: unknown } }).data
  const topic = String(url.searchParams.get('type') ?? url.searchParams.get('topic') ?? (body as { type?: unknown }).type ?? '')
  const dataId = url.searchParams.get('data.id') ?? url.searchParams.get('id') ?? (bodyData?.id != null ? String(bodyData.id) : null)

  const valid = verifyMercadoPagoSignature({
    secret,
    signatureHeader: req.headers.get('x-signature'),
    requestId: req.headers.get('x-request-id'),
    dataId,
  })
  if (!valid) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
  }

  // Otros avisos (pagos sueltos, etc.) se confirman sin hacer nada
  if (!PREAPPROVAL_TOPICS.has(topic) || !dataId) {
    return NextResponse.json({ received: true })
  }

  const supabase = createServiceRoleClient()
  const { data: sub } = await supabase
    .from('subscriptions')
    .select('id, installer_id, plan, status')
    .eq('mp_preapproval_id', dataId)
    .maybeSingle()

  // Suscripción que no es nuestra: confirmar para que MP no reintente
  if (!sub) return NextResponse.json({ received: true })

  try {
    const preapproval = await new PreApproval(getMPClient()).get({ id: dataId })
    const updated = await applySubscriptionStatus(supabase, sub, String(preapproval.status ?? ''))
    return NextResponse.json({ received: true, updated })
  } catch (err) {
    console.error('[mp-webhook] Error consultando la suscripción en MP:', err)
    // 500 para que MP reintente más tarde
    return NextResponse.json({ error: 'Upstream error' }, { status: 500 })
  }
}
