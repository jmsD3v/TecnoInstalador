# CLAUDE.md - Token Efficient Rules

@AGENTS.md

## Objetivo y criterio de terminado

- Partí del resultado que se pide y elegí vos el camino. Usá un skill cuando ayude a llegar mejor, no por obligación.
- Un cambio está terminado cuando pasan `pnpm test`, `pnpm exec tsc --noEmit` y `pnpm build`, y lo viste funcionar en la app corriendo.
- Si algo no se pudo comprobar, decilo con todas las letras.
- Nunca toques la base de producción ni apliques migraciones sin el OK de Juanma en la conversación.

## Approach

- Think before acting. Read existing files before writing code.
- Be concise in output but thorough in reasoning.
- Prefer editing over rewriting whole files.
- Do not re-read files you have already read unless the file may have changed.
- Test your code before declaring done.
- No sycophantic openers or closing fluff.
- Keep solutions simple and direct.
- Always delete dead code — unused functions, unreachable routes, orphaned helpers.
- User instructions always override this file.
- Usá siempre este footer en todas mis aplicaciones, sitios y proyectos:

**Copyright © {new Date().getFullYear()} Desarrollado desde Las Breñas con 💜 por [@jmsDev](https://www.linkedin.com/in/jmsilva83) — All rights reserved**

Reglas:

- El año debe actualizarse automáticamente usando `new Date().getFullYear()`.
- El texto debe mantenerse exactamente igual.
- El enlace de @jmsDev siempre apunta a mi LinkedIn.
- El estilo debe ser minimalista, moderno y compatible con dark mode.
