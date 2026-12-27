---
name: verify
description: Comprueba un cambio de TecnoInstalador en la app corriendo, con una base Supabase local y un navegador real. Usar antes de dar por terminado cualquier cambio de código.
---

# Verificar TecnoInstalador

Nunca corras esto contra producción: crea cuentas, reseñas y links. Todo va contra una base local descartable.

## 1. Chequeos rápidos

```bash
pnpm install --frozen-lockfile
pnpm test
pnpm exec tsc --noEmit
```

`pnpm lint` ya falla en `main` con 51 errores previos. Mirá solo los archivos que tocaste.

## 2. Levantar la app

Necesita Docker corriendo, Chrome y Playwright global (`pnpm add -g playwright` si falta).

```bash
bash .claude/skills/verify/levantar-local.sh
set -a; . /tmp/tecnoinstalador-verify/app.env; set +a
pnpm build
pnpm start -p 3100    # en segundo plano; anotá el PID para cerrarlo
```

- Cargá `app.env` siempre, también antes del build. Sus valores le ganan a `.env.local`, que puede tener claves reales.
- Cada corrida del script borra la base local y la arma de nuevo.
- En la nube, si Docker no está corriendo, arrancalo con `dockerd`.

## 3. Recorrer los flujos

```bash
node .claude/skills/verify/recorrido.mjs
```

Usá la misma terminal donde cargaste `app.env`. Tarda unos 25 segundos. Cubre registro, onboarding, búsqueda, perfil público, reseñas (link usado, doble envío, datos inválidos), consultas, suscripción sin configurar, sesión perdida, login y 360 px sin scroll horizontal. Deja capturas en `/tmp/tecnoinstalador-verify/capturas`: abrilas y miralas, no alcanza con que dé OK.

Después probá a mano, con Playwright, **lo que cambió tu tarea**: el caso feliz, vacío, texto enorme, doble click y sesión vencida. Si es un flujo que va a seguir existiendo, sumá el paso a `recorrido.mjs`.

El 27/12/2026 `main` daba 26 de 30: fallaban los dos chequeos de onboarding y los 360 px de notificaciones y de links de reseña. Si falla otra cosa, compará contra `main` antes de culpar a tu cambio. No cambies el chequeo para que pase.

## 4. Lo que esto no comprueba

- **Pagos con Mercado Pago:** solo se ve que avise con 503 cuando no está configurado. El cobro y el webhook necesitan credenciales de prueba.
- **Emails:** la clave es falsa, no sale ninguno.
- **Google login, dominios propios, subida de imágenes y panel de admin.**
- **La CSP:** el recorrido la omite, porque la app solo permite conectar a `*.supabase.co`. Si tocás `src/proxy.ts` o cargás algo de otro dominio, revisá la consola en una vista previa.
- **El esquema de producción:** a `supabase/migrations` le faltan tablas y columnas que el código usa. `esquema-local.sql` las completa deduciéndolas del código, así que un cambio de base puede andar acá y fallar en producción.

## 5. Cerrar e informar

Cerrá la app por su PID y la base con `cd /tmp/tecnoinstalador-verify && pnpm dlx supabase@3.8.0 stop --no-backup`.

Informá qué probaste, qué viste y qué quedó sin comprobar. Si algo falló, decilo con el mensaje.
