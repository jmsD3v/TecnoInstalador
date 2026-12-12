import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createServiceRoleClient } from '@/lib/supabase/service'
import { sendNewReviewEmail } from '@/lib/email'

const bodySchema = z.object({
  token: z.string().min(1).max(100),
  rating: z.number().int().min(1).max(5),
  comentario: z.string().trim().max(1000).optional().nullable(),
  clientName: z.string().trim().max(100).optional().nullable(),
})

export async function POST(req: NextRequest) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Datos inválidos' }, { status: 400 })
  }
  const { token, rating } = parsed.data
  const comentario = parsed.data.comentario || null
  const clientName = parsed.data.clientName || null

  const supabase = createServiceRoleClient()

  // Marcar el link como usado de forma atómica: si dos envíos llegan juntos, solo uno pasa
  const { data: invite, error: claimError } = await supabase
    .from('review_invites')
    .update({ used_at: new Date().toISOString() })
    .eq('token_unico', token)
    .is('used_at', null)
    .select('installer_id, installer:installers(user_id, nombre, nombre_comercial, url_slug)')
    .maybeSingle()

  if (claimError || !invite) {
    return NextResponse.json({ error: 'El link no es válido o ya fue utilizado' }, { status: 409 })
  }

  const { error: reviewError } = await supabase.from('reviews').insert({
    installer_id: invite.installer_id,
    rating,
    comentario,
    client_name: clientName,
    is_public: true,
    source: 'link_unico',
  })

  if (reviewError) {
    console.error('[reviews/submit] insert failed:', reviewError.message)
    // Devolver el link a su estado para que el cliente pueda reintentar
    await supabase.from('review_invites').update({ used_at: null }).eq('token_unico', token)
    return NextResponse.json({ error: 'No pudimos guardar la reseña. Intentá de nuevo.' }, { status: 500 })
  }

  // Enviar email al instalador (fire-and-forget)
  const installer = invite.installer as unknown as { user_id: string; nombre: string | null; nombre_comercial: string | null; url_slug: string } | null
  if (installer) {
    const { data: authUser } = await supabase.auth.admin.getUserById(installer.user_id)
    const installerEmail = authUser?.user?.email

    if (installerEmail) {
      const installerName = installer.nombre_comercial ?? installer.nombre ?? 'Instalador'
      const profileUrl = `${process.env.NEXT_PUBLIC_APP_URL}/i/${installer.url_slug}`

      sendNewReviewEmail({
        installerName,
        installerEmail,
        reviewerName: clientName || null,
        rating,
        comment: comentario || null,
        profileUrl,
      }).catch(err => console.error('[email] sendNewReviewEmail failed:', err))
    }
  }

  // In-app notification (fire-and-forget)
  const ratingStars = '⭐'.repeat(rating)
  supabase.from('notifications').insert({
    installer_id: invite.installer_id,
    type: 'review',
    title: `Nueva reseña ${ratingStars}`,
    body: clientName
      ? `${clientName} te dejó ${rating} estrella${rating === 1 ? '' : 's'}${comentario ? `: "${comentario.slice(0, 80)}"` : '.'}`
      : `Recibiste una reseña de ${rating} estrella${rating === 1 ? '' : 's'}.`,
    link: '/dashboard/reviews',
  }).then(() => {})

  return NextResponse.json({ ok: true })
}
