/**
 * Columnas de `installers` que se pueden mostrar en listados públicos.
 * No usar `*`: las páginas de búsqueda mandan estos datos al navegador y `*`
 * incluye user_id, suscripción, códigos de referido y otros datos internos.
 */
export const PUBLIC_INSTALLER_COLUMNS =
  'id, nombre, apellido, nombre_comercial, titulo_profesional, ciudad, provincia, whatsapp, url_slug, plan, trial_ends_at, foto_perfil_url, avg_rating, total_reviews, reviews_count, is_verified'

/** Saca comas, paréntesis y comodines para que el texto no altere un filtro .or() de PostgREST. */
export function sanitizeSearchTerm(q: string): string {
  return q.trim().replace(/[,()%*\\.:]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80)
}
