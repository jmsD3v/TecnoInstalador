import { unstable_cache } from 'next/cache'
import { createServiceRoleClient } from '@/lib/supabase/service'

export interface HomeStats {
  installers: number
  reviews: number
  avgRating: number | null
  contacts: number
  trades: number
}

const PAGE = 1000

/** Suma whatsapp_clicks paginando, porque PostgREST corta cada respuesta en 1000 filas. */
async function sumWhatsappClicks(db: ReturnType<typeof createServiceRoleClient>): Promise<number> {
  let total = 0
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db.from('stats').select('whatsapp_clicks').range(from, from + PAGE - 1)
    if (error || !data) return total
    total += data.reduce((acc, r) => acc + (r.whatsapp_clicks ?? 0), 0)
    if (data.length < PAGE) return total
  }
}

async function fetchHomeStats(): Promise<HomeStats> {
  const db = createServiceRoleClient()

  const [installersRes, tradesRes, contacts] = await Promise.all([
    db.from('installers').select('avg_rating, total_reviews').eq('is_active', true).range(0, 9999),
    db.from('trades').select('id', { count: 'exact', head: true }),
    sumWhatsappClicks(db),
  ])

  const rows = installersRes.data ?? []
  const reviews = rows.reduce((acc, r) => acc + (r.total_reviews ?? 0), 0)
  const weighted = rows.reduce((acc, r) => acc + Number(r.avg_rating ?? 0) * (r.total_reviews ?? 0), 0)

  return {
    installers: rows.length,
    reviews,
    avgRating: reviews > 0 ? Math.round((weighted / reviews) * 10) / 10 : null,
    contacts,
    trades: tradesRes.count ?? 0,
  }
}

/** Datos reales de la portada, cacheados 1 hora para no consultar la base en cada visita. */
export const getHomeStats = unstable_cache(fetchHomeStats, ['home-stats'], { revalidate: 3600 })
