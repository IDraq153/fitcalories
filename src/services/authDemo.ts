import type { AuthService } from './types'

export const demoAuth: AuthService = {
  subscribe(listener) {
    listener({ status: 'signed_in', user: { id: 'demo', email: '' }, expired: false })
    return () => {}
  },
  getToken: async () => 'demo',
  refresh: async () => true,
  expire: () => {},
  signIn: async () => {},
  signUp: async () => 'signed_in',
  signOut: async () => {},
}
