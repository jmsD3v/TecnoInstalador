'use client'

import { getPasswordStrength, PASSWORD_RULES_TEXT } from '@/lib/password'

const LABELS = ['', 'Débil', 'Aceptable', 'Fuerte'] as const
const COLORS = ['bg-muted', 'bg-red-500', 'bg-amber-500', 'bg-green-600'] as const

export function PasswordStrength({ password }: { password: string }) {
  const strength = getPasswordStrength(password)
  return (
    <div className="space-y-1" aria-live="polite">
      <div className="flex gap-1" aria-hidden="true">
        {[1, 2, 3].map(i => (
          <div key={i} className={`h-1 flex-1 rounded-full ${strength >= i ? COLORS[strength] : 'bg-muted'}`} />
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        {strength === 0 ? PASSWORD_RULES_TEXT : `Seguridad: ${LABELS[strength]}${strength === 1 ? ` · ${PASSWORD_RULES_TEXT}` : ''}`}
      </p>
    </div>
  )
}
