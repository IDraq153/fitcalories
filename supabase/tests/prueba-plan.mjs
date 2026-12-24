// Pruebas de 04_plan.sql sobre PGlite. Uso: node prueba-plan.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const leer = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8');
const ANA = '11111111-1111-1111-1111-111111111111';
const BETO = '22222222-2222-2222-2222-222222222222';
const ID = '44444444-4444-4444-4444-444444444444';

const db = new PGlite();
await db.exec(leer('./stubs.sql'));
await db.query('insert into auth.users (id) values ($1), ($2)', [ANA, BETO]);
await db.exec(leer('../01_esquema.sql'));
await db.exec(leer('../04_plan.sql'));

async function como(rol, usuario, sql, params) {
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [usuario ?? '']);
  await db.exec(`set role ${rol}`);
  try {
    return (await db.query(sql, params)).rows;
  } finally {
    await db.exec('reset role');
  }
}
const ana = (sql, p) => como('authenticated', ANA, sql, p);
const beto = (sql, p) => como('authenticated', BETO, sql, p);

// Las mismas sentencias que genera el upsert de la API.
const plan = `insert into public.planes (user_id, datos) values ($1, $2)
  on conflict (user_id) do update set user_id = excluded.user_id, datos = excluded.datos`;
const entreno = `insert into public.entrenos (user_id, id, tipo, minutos, intensidad, kcal, grupos) values ($1, $2, 'fuerza', $3, 'media', 200, '{Pecho}')
  on conflict (user_id, id) do update set minutos = excluded.minutos`;
await ana(plan, [ANA, { peso_kg: 60 }]);
await ana(plan, [ANA, { peso_kg: 61 }]);
await ana(entreno, [ANA, ID, 30]);
await ana(entreno, [ANA, ID, 45]);

// Segunda ejecución: sin errores y sin perder datos.
await db.exec(leer('../04_plan.sql'));
assert.equal((await ana('select datos from public.planes'))[0].datos.peso_kg, 61);
assert.deepEqual(await ana('select minutos from public.entrenos'), [{ minutos: 45 }]);
console.log('ok - 04 dos veces, upsert sin duplicar');

// Aislamiento.
for (const t of ['planes', 'entrenos']) {
  assert.equal((await beto(`select * from public.${t}`)).length, 0);
  await beto(`delete from public.${t}`);
  await beto(`update public.${t} set updated_at = now()`);
  assert.equal((await ana(`select * from public.${t}`)).length, 1);
  await assert.rejects(como('anon', null, `select * from public.${t}`), /permission denied/);
  await assert.rejects(como('anon', null, `delete from public.${t}`), /permission denied/);
}
await assert.rejects(beto(plan, [ANA, {}]), /row-level security/);
await assert.rejects(beto(entreno, [ANA, ID, 1]), /row-level security/);
await assert.rejects(ana(`update public.entrenos set user_id = $1`, [BETO]), /row-level security/);
// Mismo id en otra cuenta: fila propia, sin tocar la ajena.
await beto(entreno, [BETO, ID, 10]);
assert.deepEqual(await ana('select minutos from public.entrenos'), [{ minutos: 45 }]);
console.log('ok - RLS: cada cuenta ve y cambia solo lo suyo');

await assert.rejects(ana(entreno, [ANA, ID, 0]), /check constraint/);
await assert.rejects(ana(plan, [ANA, '[1]']), /check constraint/);
await db.query('delete from auth.users where id = $1', [ANA]);
assert.equal((await db.query('select * from public.planes')).rows.length, 0);
assert.equal((await db.query('select * from public.entrenos')).rows.length, 1);
console.log('ok - límites y borrado en cascada');
