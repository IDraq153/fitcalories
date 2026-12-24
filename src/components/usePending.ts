import { useEffect, useState } from 'react'
import { auth, offline } from '../services'
import type { Pending } from '../services/offlineStore'

/** Lo que falta subir o revisar en la cuenta actual. Siempre vacío en modo de prueba. */
export function usePending(): Pending[] {
  const [list, setList] = useState<Pending[]>([])
  useEffect(() => {
    if (!offline) return
    let alive = true
    let latest = 0
    const read = () => {
      const id = ++latest
      offline!.pending().then(
        (l) => alive && id === latest && setList(l),
        () => {},
      )
    }
    const unsubscribe = offline.subscribe(read)
    const unwatch = auth.subscribe(read)
    return () => {
      alive = false
      unsubscribe()
      unwatch()
    }
  }, [])
  return list
}
