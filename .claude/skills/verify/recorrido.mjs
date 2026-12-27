// Recorre los flujos principales en un navegador real contra la base local.
// Uso: node .claude/skills/verify/recorrido.mjs
// La app tiene que estar en http://localhost:3100 y app.env cargado en la terminal.
import { execSync } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'

const BASE = process.env.VERIFY_URL ?? 'http://localhost:3100'
const DB = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
const isLocal = (url) => /^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(url)
if (!isLocal(BASE) || !isLocal(DB)) {
  console.error('Este recorrido crea datos: la app y la base tienen que ser locales. ¿Cargaste app.env?')
  process.exit(1)
}
const OUT = join(process.env.VERIFY_DIR ?? '/tmp/tecnoinstalador-verify', 'capturas')
mkdirSync(OUT, { recursive: true })

// Playwright no es dependencia del proyecto: se usa el instalado globalmente.
const requireGlobal = createRequire(join(execSync('npm root -g').toString().trim(), 'x.js'))
const { chromium } = requireGlobal('playwright')

const results = []
const check = (name, ok, detail = '') => {
  results.push(ok)
  console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}${detail ? `: ${detail}` : ''}`)
}
const step = async (name, fn) => {
  try {
    const detail = await fn()
    check(name, true, detail || '')
  } catch (err) {
    check(name, false, String(err.message ?? err).split('\n')[0])
    await page.screenshot({ path: join(OUT, `falla-${results.length}.png`) }).catch(() => {})
  }
}
const expect = (cond, msg) => { if (!cond) throw new Error(msg) }

const browser = await chromium.launch({ channel: process.env.VERIFY_CHANNEL ?? 'chrome' })
// La CSP solo deja conectar a *.supabase.co; se omite acá para no aflojarla en la app.
const context = await browser.newContext({ bypassCSP: true, viewport: { width: 1280, height: 800 }, locale: 'es-AR' })
context.setDefaultTimeout(8_000)
const page = await context.newPage()
const pageErrors = []
page.on('pageerror', (e) => pageErrors.push(`${page.url()} ${e.message}`))

// Espera a que la página responda: un click antes de que React hidrate se pierde.
const open = (p, path) => p.goto(BASE + path, { waitUntil: 'networkidle' })
const post = (path, data) => context.request.post(BASE + path, { data })

// Acceso directo a la base local, para preparar datos y mirar qué quedó guardado.
const db = async (path, method = 'GET', data) => {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  const res = await fetch(DB + path, {
    method,
    headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json', prefer: 'return=representation' },
    body: data && JSON.stringify(data),
  })
  if (!res.ok) throw new Error(`base local: ${res.status} ${await res.text()}`)
  return res.json()
}
const run = Date.now()

// Un instalador anterior ya activo: sin él no se ven los errores de "agarra el perfil de otro".
const other = await db('/auth/v1/admin/users', 'POST', { email: `otro-${run}@example.com`, password: 'Prueba-Local-1', email_confirm: true })
await db('/rest/v1/installers', 'POST', {
  user_id: other.id, nombre: 'Otro', apellido: 'Instalador', ciudad: 'Resistencia', provincia: 'Chaco',
  whatsapp: '5493624000000', url_slug: `otro-${run}`, onboarding_completed: true,
})

const email = `verify-${run}@example.com`
const password = 'Prueba-Local-1'
const PHONE = `3731${String(run).slice(-6)}`
const WHATSAPP = `549${PHONE}`
let slug = ''
let token = ''

await step('registro: contraseña débil no avanza', async () => {
  await open(page, `/auth/register`)
  await page.getByPlaceholder('tu@email.com').fill(email)
  await page.locator('input[autocomplete="new-password"]').fill('aaaaaaaa')
  await page.getByRole('button', { name: 'Continuar', exact: true }).click()
  await page.waitForTimeout(500)
  expect(await page.getByText('Paso 1 de 2').isVisible(), 'pasó al paso 2')
})

await step('registro: cuenta y perfil', async () => {
  await page.locator('input[autocomplete="new-password"]').fill(password)
  await page.getByRole('button', { name: 'Continuar', exact: true }).click()
  await page.getByText('Paso 2 de 2').waitFor()
  const inputs = page.locator('form input')
  for (const [i, v] of ['Ana', "O'Connor Ñandú", 'Las Breñas', 'Chaco', PHONE].entries()) await inputs.nth(i).fill(v)
  await page.getByRole('button', { name: 'Crear mi perfil' }).click()
  await page.waitForURL('**/dashboard/onboarding')
  await page.waitForLoadState('networkidle')
})

await step('onboarding: elegir oficio y terminar', async () => {
  await page.getByRole('button', { name: /Empezar/ }).click()
  await page.getByRole('button', { name: 'Electricidad' }).click()
  await page.getByRole('button', { name: /Continuar/ }).click()
  await page.getByRole('button', { name: /Ir a mi dashboard/ }).click()
  await page.waitForURL('**/dashboard')
  await page.screenshot({ path: join(OUT, 'dashboard.png') })
  const [mine] = await db(`/rest/v1/installers?whatsapp=eq.${WHATSAPP}&order=created_at.desc&limit=1&select=installer_trades(trade:trades(slug))`)
  expect(mine.installer_trades[0]?.trade.slug === 'electricidad', 'el oficio no quedó guardado')
})
// Si el onboarding falló, se completa a mano para poder probar lo que sigue.
await db(`/rest/v1/installers?whatsapp=eq.${WHATSAPP}`, 'PATCH', { onboarding_completed: true })

await step('onboarding: los oficios ofrecidos existen en la base', async () => {
  const source = readFileSync(new URL('../../../src/app/dashboard/onboarding/page.tsx', import.meta.url), 'utf8')
  const offered = [...source.matchAll(/slug: '([^']+)'/g)].map((m) => m[1])
  const existing = new Set((await db('/rest/v1/trades?select=slug')).map((t) => t.slug))
  const missing = offered.filter((s) => !existing.has(s))
  expect(offered.length > 0 && missing.length === 0, `faltan ${missing.join(', ')}`)
})

await step('reseña: crear link de invitación', async () => {
  await open(page, `/dashboard/reviews/invites`)
  await page.getByRole('button', { name: 'Nuevo link' }).click()
  await page.getByPlaceholder('Ej: Juan García').fill('Cliente Prueba')
  await page.getByRole('button', { name: 'Generar link' }).click()
  const text = await page.getByText(/^\/review\//).first().textContent()
  token = text.trim().replace('/review/', '')
  expect(token.length > 10, 'sin token')
})

await step('búsqueda: el perfil nuevo aparece', async () => {
  const [mine] = await db(`/rest/v1/installers?whatsapp=eq.${WHATSAPP}&select=url_slug`)
  slug = mine.url_slug
  await open(page, `/buscar?q=${encodeURIComponent('Ñandú')}`)
  await page.locator(`a[href="/i/${slug}"]`).first().waitFor()
  return slug
})

await step('búsqueda: comodines y texto enorme no rompen', async () => {
  for (const q of ['%', '),nombre.ilike.*', 'a'.repeat(2000)]) {
    const res = await open(page, `/buscar?q=${encodeURIComponent(q)}`)
    expect(res.status() === 200, `HTTP ${res.status()} con ${q.slice(0, 20)}`)
  }
})

await step('reseña: el cliente la envía sin sesión', async () => {
  const anon = await browser.newContext({ bypassCSP: true })
  const p = await anon.newPage()
  await open(p, `/review/${token}`)
  await p.getByRole('button', { name: '5 estrellas' }).click()
  await p.locator('textarea').fill('Muy prolijo <b>y puntual</b>')
  await p.locator('button[type="submit"]').click()
  await p.getByText('¡Gracias por tu reseña!').waitFor()
  await anon.close()
})

await step('reseña: link usado responde 409', async () => {
  const res = await post('/api/reviews/submit', { token, rating: 5 })
  expect(res.status() === 409, `HTTP ${res.status()}`)
})

await step('reseña: doble envío simultáneo guarda una sola', async () => {
  await open(page, `/dashboard/reviews/invites`)
  await page.getByRole('button', { name: 'Nuevo link' }).click()
  await page.getByRole('button', { name: 'Generar link' }).click()
  const fresh = page.getByText(/^\/review\//).filter({ hasNotText: token }).first()
  const second = (await fresh.textContent()).trim().replace('/review/', '')
  const codes = (await Promise.all([1, 2, 3].map(() => post('/api/reviews/submit', { token: second, rating: 4 })))).map((r) => r.status())
  expect(codes.filter((c) => c === 200).length === 1, codes.join(','))
  return codes.join(',')
})

await step('reseña: datos inválidos responden 400', async () => {
  for (const body of [{}, { token: 'x', rating: 9 }, { token: 'x', rating: 5, comentario: 'a'.repeat(5000) }]) {
    const res = await post('/api/reviews/submit', body)
    expect(res.status() === 400, `HTTP ${res.status()}`)
  }
})

await step('perfil público: muestra la reseña y escapa el HTML', async () => {
  await open(page, `/i/${slug}`)
  const body = await page.locator('body').innerText()
  expect(body.includes('<b>y puntual</b>'), 'no se ve el comentario tal cual se escribió')
  await page.screenshot({ path: join(OUT, 'perfil.png'), fullPage: true })
})

await step('consulta: vacía, inválida y límite por IP', async () => {
  const send = (data) => context.request.post(`${BASE}/api/track/quote-request`, { data, headers: { 'x-forwarded-for': `10.0.0.${Date.now() % 250}` } })
  const ip = { 'x-forwarded-for': `10.1.${Date.now() % 250}.1` }
  expect((await send({})).status() === 400, 'el cuerpo vacío no dio 400')
  const codes = []
  for (let i = 0; i < 4; i++) {
    codes.push((await context.request.post(`${BASE}/api/track/quote-request`, { data: { installer_id: crypto.randomUUID() }, headers: ip })).status())
  }
  expect(codes.join() === '404,404,404,429', codes.join())
  return codes.join()
})

await step('suscripción: sin configurar Mercado Pago avisa con 503', async () => {
  const res = await post('/api/payments/subscribe', { plan: 'PRO', period: 'monthly' })
  expect(res.status() === 503, `HTTP ${res.status()}`)
  expect((await post('/api/payments/subscribe', { plan: 'GRATIS', period: 'x' })).status() === 400, 'plan inválido aceptado')
})

const PUBLIC = ['/', '/buscar', '/planes', `/i/${slug}`, '/auth/login', '/auth/register']
const PRIVATE = ['/dashboard', '/dashboard/profile', '/dashboard/plan', '/dashboard/reviews', '/dashboard/reviews/invites', '/dashboard/leads', '/dashboard/notifications']
await page.setViewportSize({ width: 360, height: 740 })
for (const path of [...PUBLIC, ...PRIVATE]) {
  await step(`360 px sin scroll horizontal ${path.startsWith('/i/') ? '/i/[slug]' : path}`, async () => {
    const res = await open(page, path)
    expect(res.status() < 400, `HTTP ${res.status()}`)
    await page.screenshot({ path: join(OUT, `360${path.replace(/\W+/g, '-')}.png`) })
    const extra = await page.evaluate(() => {
      window.scrollTo(9999, 0)
      return Math.round(window.scrollX)
    })
    expect(extra === 0, `se corre ${extra} px`)
  })
}

await step('sesión perdida: el panel manda al login y las APIs dan 401', async () => {
  await context.clearCookies()
  await open(page, `/dashboard`)
  expect(page.url().includes('/auth/login'), page.url())
  const res = await post('/api/payments/subscribe', { plan: 'PRO', period: 'monthly' })
  expect(res.status() === 401, `HTTP ${res.status()}`)
})

await step('login: clave mala avisa, clave buena entra', async () => {
  await page.locator('input[type="email"]').fill(email)
  await page.locator('input[type="password"]').fill('mala')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await page.getByText('Email o contraseña incorrectos.').waitFor()
  await page.locator('input[type="password"]').fill(password)
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await page.waitForURL('**/dashboard')
})

check('sin errores de JavaScript en el navegador', pageErrors.length === 0, [...new Set(pageErrors)].slice(0, 3).join(' | '))
await browser.close()
const failed = results.filter((ok) => !ok).length
console.log(`\n${results.length - failed} de ${results.length} OK. Capturas en ${OUT}`)
process.exit(failed ? 1 : 0)
