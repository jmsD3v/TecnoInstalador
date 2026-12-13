// Reglas de contraseña compartidas entre registro y cambio de contraseña.
// Supabase Auth guarda con bcrypt, que solo usa los primeros 72 bytes.
export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 72

export const PASSWORD_RULES_TEXT = 'Mínimo 8 caracteres, con al menos una mayúscula, un número y un carácter especial'

export function getPasswordErrors(password: string): string[] {
  const errors: string[] = []
  if (password.length < PASSWORD_MIN) errors.push(`Tiene que tener al menos ${PASSWORD_MIN} caracteres`)
  if (new TextEncoder().encode(password).length > PASSWORD_MAX) errors.push(`No puede superar los ${PASSWORD_MAX} caracteres`)
  if (!/\p{Lu}/u.test(password)) errors.push('Tiene que incluir al menos una letra mayúscula')
  if (!/\d/.test(password)) errors.push('Tiene que incluir al menos un número')
  if (!/[^\p{L}\d\s]/u.test(password)) errors.push('Tiene que incluir al menos un carácter especial (por ejemplo ! @ # $ %)')
  return errors
}

export function isValidPassword(password: string): boolean {
  return getPasswordErrors(password).length === 0
}

export interface PasswordCheck {
  label: string
  ok: boolean
}

// Las 4 reglas que se muestran como checklist mientras se escribe.
export function getPasswordChecks(password: string): PasswordCheck[] {
  return [
    { label: `Al menos ${PASSWORD_MIN} caracteres`, ok: password.length >= PASSWORD_MIN },
    { label: 'Una letra mayúscula', ok: /\p{Lu}/u.test(password) },
    { label: 'Un número', ok: /\d/.test(password) },
    { label: 'Un carácter especial (! @ # $ %…)', ok: /[^\p{L}\d\s]/u.test(password) },
  ]
}

export type PasswordStrength = 0 | 1 | 2 | 3

// 0 = vacía, 1 = débil (rojo), 2 = media (amarillo), 3 = segura (verde)
export function getPasswordStrength(password: string): PasswordStrength {
  if (!password) return 0
  if (isValidPassword(password)) return 3
  const met = getPasswordChecks(password).filter(c => c.ok).length
  return met >= 3 ? 2 : 1
}

// Traduce los errores de contraseña que devuelve Supabase Auth.
export function translateAuthPasswordError(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('should be at least') || m.includes('weak') || m.includes('should contain')) {
    return `La contraseña no es segura. ${PASSWORD_RULES_TEXT}.`
  }
  if (m.includes('same') && m.includes('password')) return 'La nueva contraseña tiene que ser distinta de la anterior.'
  return message
}
