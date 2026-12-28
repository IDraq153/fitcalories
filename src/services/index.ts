// Único punto donde se eligen las implementaciones. En modo conectado, la cola sin conexión envuelve `meals`.
import { createClient } from '@supabase/supabase-js'
import { APPS_SCRIPT_URL, SUPABASE_ANON_KEY, SUPABASE_URL } from '../config'
import { createAppsScriptAnalyzer } from './analyzerAppsScript'
import { createDemoAnalyzer, type DemoCase } from './analyzerDemo'
import { demoAuth } from './authDemo'
import { createSupabaseAuth } from './authSupabase'
import { createOffline, type Offline } from './offline'
import { createOfflineStore } from './offlineStore'
import { createIdbMeals } from './mealsIdb'
import { createSupabaseMeals } from './mealsSupabase'
import { createLocalReferences } from './referencesLocal'
import { createSupabaseReferences } from './referencesSupabase'
import { createPlanStore, type PlanStore } from './planStore'
import { createPlanSupabase } from './planSupabase'
import { createRunner } from './supabaseQuery'
import { createLocalVersions, createSupabaseVersions } from './versions'
import type { Analyzer, AuthService, MealRepository, ReferenceStore, VersionStore } from './types'

export const isDemo = !SUPABASE_URL || !SUPABASE_ANON_KEY || !APPS_SCRIPT_URL

interface Services {
  auth: AuthService
  meals: MealRepository
  references: ReferenceStore
  analyzer: Analyzer
  plan: PlanStore
  versions: VersionStore
  /** No existe en modo de prueba: todo vive en el teléfono. */
  offline?: Offline
}

function demo(): Services {
  return {
    auth: demoAuth,
    meals: createIdbMeals(),
    references: createLocalReferences(localStorage),
    plan: createPlanStore({ storage: localStorage, userId: () => 'demo' }),
    versions: createLocalVersions(localStorage, () => 'demo'),
    analyzer: createDemoAnalyzer({
      // Para pruebas: localStorage['lc-demo-caso'] = 'ok' | 'sin_referencia' | 'error'
      forced: () => (localStorage.getItem('lc-demo-caso') as DemoCase | null) ?? undefined,
    }),
  }
}

function connected(): Services {
  const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    // Con mala señal, mejor un error claro que una espera sin fin.
    global: { fetch: (input, init) => fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(30_000) }) },
  })
  const auth = createSupabaseAuth(client, localStorage)
  const run = createRunner(auth)
  const references = createSupabaseReferences(client, run, auth.userId, localStorage)
  const analyzer = createAppsScriptAnalyzer(APPS_SCRIPT_URL)
  const offline = createOffline({
    store: createOfflineStore(),
    remote: createSupabaseMeals(client, run, references),
    analyzer,
    auth,
    references,
    userId: auth.userId,
  })
  const plan = createPlanStore({ storage: localStorage, userId: auth.userId, remote: createPlanSupabase(client, run) })
  const versions = createSupabaseVersions(client, run, auth.userId, localStorage)
  return { auth, references, analyzer, offline, plan, versions, meals: offline.meals }
}

export const { auth, meals, references, analyzer, offline, plan, versions }: Services = isDemo ? demo() : connected()
