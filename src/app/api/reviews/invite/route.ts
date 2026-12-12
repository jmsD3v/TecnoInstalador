import { NextRequest, NextResponse } from 'next/server'
import { createServiceRoleClient } from '@/lib/supabase/service'

/**
 * Datos mínimos de un link de reseña, leídos del lado del servidor.
 * Así la página de reseña no necesita leer review_invites con la clave pública
 * (que expondría todos los links y los datos de contacto de los clientes).
 */
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token')
  if (!token || token.length > 100) {
    return NextResponse.json({ error: 'invalid' }, { status: 400 })
  }

  const { data } = await createServiceRoleClient()
    .from('review_invites')
    .select('client_name, used_at, installer:installers(nombre, apellido, nombre_comercial, url_slug)')
    .eq('token_unico', token)
    .maybeSingle()

  if (!data) return NextResponse.json({ error: 'invalid' }, { status: 404 })

  return NextResponse.json(
    { clientName: data.client_name, used: !!data.used_at, installer: data.installer },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
