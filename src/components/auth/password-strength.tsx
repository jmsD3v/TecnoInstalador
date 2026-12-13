'use client'

import { Check, X } from 'lucide-react'
import { getPasswordChecks, getPasswordStrength } from '@/lib/password'

const LEVELS = {
  0: { label: '', bar: 'bg-muted', width: 'w-0' },
  1: { label: 'Débil', bar: 'bg-red-500', width: 'w-1/3' },
  2: { label: 'Media', bar: 'bg-amber-500', width: 'w-2/3' },
  3: { label: 'Segura', bar: 'bg-green-600', width: 'w-full' },
} as const

// Barrita fina + checklist de reglas, para no depender solo del color.
export function PasswordStrength({ password }: { password: string }) {
  const strength = getPasswordStrength(password)
  const level = LEVELS[strength]
  const checks = getPasswordChecks(password)

  return (
    <div className="space-y-2 pt-1">
      <div
        className="h-1 w-full overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-label="Seguridad de la contraseña"
        aria-valuemin={0}
        aria-valuemax={3}
        aria-valuenow={strength}
        aria-valuetext={level.label || 'Sin contraseña'}
      >
        <div className={`h-full rounded-full transition-all duration-500 ease-out motion-reduce:transition-none ${level.bar} ${level.width}`} />
      </div>
      <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
        {checks.map(check => (
          <li
            key={check.label}
            className={`flex items-center gap-1.5 text-xs transition-colors duration-300 ${check.ok ? 'text-green-700 dark:text-green-400' : 'text-muted-foreground'}`}
          >
            {check.ok
              ? <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              : <X className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />}
            <span>{check.label}<span className="sr-only">{check.ok ? ' (cumplido)' : ' (falta)'}</span></span>
          </li>
        ))}
      </ul>
    </div>
  )
}
