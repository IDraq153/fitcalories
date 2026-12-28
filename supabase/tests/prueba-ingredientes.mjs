// 06 y 07 sobre PGlite. Uso: node prueba-ingredientes.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const leer = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8');
const ANA = '11111111-1111-1111-1111-111111111111';
const BETO = '22222222-2222-2222-2222-222222222222';
const db = new PGlite();
for (const f of ['./stubs.sql']) await db.exec(leer(f));
await db.query('insert into auth.users (id) values ($1), ($2)', [ANA, BETO]);
for (const f of ['01_esquema', '02_alimentos', '03_bebidas', '05_mas_alimentos']) await db.exec(leer(`../${f}.sql`));

await db.exec(leer('../06_ronda2.sql'));
await db.exec(leer('../06_ronda2.sql'));
const n = async (w) => (await db.query(`select count(*)::int n from public.alimentos where ${w}`)).rows[0].n;
assert.equal(await n('true'), 333);
assert.equal(await n(`fuente = 'MARCA'`), 6);
const csv = leer('../../data/alimentos.csv').trim().split(/\r?\n/).slice(264);
for (const [i, linea] of csv.entries()) {
  const r = (await db.query('select nombre from public.alimentos where id = $1', [264 + i])).rows[0];
  assert.ok(linea.includes(r.nombre));
}
console.log('ok - 06: 70 filas, sin duplicados, ids iguales a los de la app');

await db.exec(leer('../07_ingredientes.sql'));
await db.exec(leer('../07_ingredientes.sql'));
async function como(usuario, sql, params) {
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [usuario ?? '']);
  await db.exec(`set role ${usuario ? 'authenticated' : 'anon'}`);
  try {
    return (await db.query(sql, params)).rows;
  } finally {
    await db.exec('reset role');
  }
}
const ing = [{ nombre: 'Leche', gramos: 100, activo: false }];
await como(ANA, 'select public.guardar_comida($1, $2)', [
  { client_id: '44444444-4444-4444-4444-444444444444', tipo: 'snack', kcal: 1 },
  JSON.stringify([{ nombre: 'Ponche', gramos: 150, kcal: 1, ingredientes: ing }, { nombre: 'Pan', gramos: 30, kcal: 1 }]),
]);
assert.deepEqual((await como(ANA, 'select ingredientes from public.comida_alimentos order by orden')).map((r) => r.ingredientes), [ing, null]);
console.log('ok - 07: guardar_comida conserva los ingredientes');

await como(ANA, `insert into public.mis_versiones (nombre, base_nombre, ingredientes, kcal) values ('Ponche sin leche', 'Ponche', $1, 162)`, [JSON.stringify(ing)]);
assert.equal((await como(ANA, 'select * from public.mis_versiones')).length, 1);
assert.equal((await como(BETO, 'select * from public.mis_versiones')).length, 0);
await como(BETO, 'delete from public.mis_versiones');
assert.equal((await como(ANA, 'select * from public.mis_versiones')).length, 1);
await assert.rejects(como(BETO, `insert into public.mis_versiones (user_id, nombre) values ($1, 'x')`, [ANA]), /row-level security/);
await assert.rejects(como(null, 'select * from public.mis_versiones'), /permission denied/);
await como(ANA, 'delete from public.mis_versiones');
assert.equal((await como(ANA, 'select * from public.mis_versiones')).length, 0);
console.log('ok - mis_versiones: cada cuenta lee, crea y borra solo lo suyo');
