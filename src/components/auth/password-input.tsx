'use client'

import * as React from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Input, type InputProps } from '@/components/ui/input'
import { getPasswordStrength } from '@/lib/password'
import { cn } from '@/lib/utils'

// Los puntitos de un campo de contraseña se dibujan con el color del texto,
// así que basta con cambiar ese color: rojo, amarillo y verde según las reglas.
// Se mantiene el input nativo para que sigan andando el autocompletado y los gestores de contraseñas.
const DOT_COLORS = {
  0: '',
  1: 'text-red-600 dark:text-red-400',
  2: 'text-amber-500 dark:text-amber-400',
  3: 'text-green-600 dark:text-green-400',
} as const

interface PasswordInputProps extends Omit<InputProps, 'type' | 'value'> {
  value: string
  // false = campo de login o repetir contraseña: sin colores
  showStrength?: boolean
}

export const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  ({ value, showStrength = true, className, ...props }, ref) => {
    const [visible, setVisible] = React.useState(false)
    const strength = showStrength ? getPasswordStrength(value) : 0

    return (
      <div className="relative">
        <Input
          ref={ref}
          type={visible ? 'text' : 'password'}
          value={value}
          className={cn(
            'pr-10 caret-foreground transition-colors duration-300 motion-reduce:transition-none',
            !visible && value && 'tracking-widest',
            DOT_COLORS[strength],
            className,
          )}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible(v => !v)}
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          aria-pressed={visible}
        >
          {visible ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
        </button>
      </div>
    )
  },
)
PasswordInput.displayName = 'PasswordInput'
