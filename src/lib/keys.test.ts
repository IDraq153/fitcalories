import { describe, expect, it } from 'vitest'
import * as config from '../config'
import source from '../config.ts?raw'
import { isSecretKey } from './keys'

const jwt = (role: string) => `eyJhbGciOiJIUzI1NiJ9.${btoa(JSON.stringify({ role })).replace(/=+$/, '')}.firma`

describe('claves en el frontend', () => {
  it('reconoce claves secretas', () => {
    expect(isSecretKey('sb_secret_abc123')).toBe(true)
    expect(isSecretKey(jwt('service_role'))).toBe(true)
    expect(isSecretKey(jwt('anon'))).toBe(false)
    expect(isSecretKey('sb_publishable_abc123')).toBe(false)
    expect(isSecretKey('')).toBe(false)
  })
  it('config.ts no contiene una clave secreta ni service_role', () => {
    for (const value of Object.values(config)) expect(isSecretKey(value)).toBe(false)
    // También en comentarios o constantes sin exportar.
    const tokens = source.match(/sb_secret_[\w-]+|eyJ[\w-]+\.[\w-]+\.[\w-]+/g) ?? []
    expect(tokens.filter(isSecretKey)).toEqual([])
  })
})
