import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin-auth'
import { createServiceRoleClient } from '@/lib/supabase/service'
import { z } from 'zod'

const bodySchema = z.object({ action: z.enum(['approve', 'reject']) })

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin()
  if ('error' in auth) return auth.error

  const parsed = bodySchema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: 'Invalid' }, { status: 400 })

  const { id } = await params
  const { action } = parsed.data
  const supabase = createServiceRoleClient()

  if (action === 'approve') {
    const { data: domain } = await supabase
      .from('custom_domains')
      .update({ verified: true, dns_verified_at: new Date().toISOString() })
      .eq('id', id)
      .select('installer_id, domain')
      .single()

    if (domain) {
      await supabase.from('notifications').insert({
        installer_id: domain.installer_id,
        type: 'system',
        title: '✅ Dominio verificado',
        body: `Tu dominio ${domain.domain} está activo y apuntando a tu perfil.`,
        link: '/dashboard/domain',
      })
    }
  } else {
    const { data: domain } = await supabase
      .from('custom_domains')
      .delete()
      .eq('id', id)
      .select('installer_id, domain')
      .single()

    if (domain) {
      await supabase.from('notifications').insert({
        installer_id: domain.installer_id,
        type: 'system',
        title: '❌ Dominio rechazado',
        body: `No pudimos verificar ${domain.domain}. Revisá la configuración DNS e intentá de nuevo.`,
        link: '/dashboard/domain',
      })
    }
  }

  return NextResponse.json({ ok: true })
}
