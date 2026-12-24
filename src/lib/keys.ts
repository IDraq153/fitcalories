/** true si el texto es una clave de Supabase que nunca debe ir en el frontend. */
export function isSecretKey(key: string): boolean {
  if (key.startsWith('sb_secret_')) return true
  const payload = key.split('.')[1]
  if (!payload) return false
  try {
    const { role } = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as { role?: string }
    return role === 'service_role'
  } catch {
    return false
  }
}
