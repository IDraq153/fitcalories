// 05_mas_alimentos.sql sobre PGlite: agrega 80 filas, salta las que ya existen y se puede repetir.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const leer = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8');
const db = new PGlite();
for (const f of ['./stubs.sql', '../01_esquema.sql', '../02_alimentos.sql', '../03_bebidas.sql']) await db.exec(leer(f));
const n = async (where = 'true') => (await db.query(`select count(*)::int n from public.alimentos where ${where}`)).rows[0].n;
const nuevo = leer('../05_mas_alimentos.sql');

// Una fila agregada a mano con el mismo nombre y estado no se duplica.
await db.exec(`insert into public.alimentos (id, tipo, nombre, estado, porcion_g, kcal_100g, kcal_porcion, base)
  overriding system value values (900, 'alimento', 'OLLUCO', 'sancochado', 100, 1, 1, '100g')`);
await db.exec(nuevo);
await db.exec(nuevo);
assert.equal(await n(), 183 + 80);
assert.equal(await n('id between 184 and 263'), 79);
assert.equal(await n(`lower(nombre) = 'olluco'`), 1);
await db.exec('delete from public.alimentos where id = 900');
await db.exec(nuevo);
assert.equal(await n('id between 184 and 263'), 80);
const repetidas = await db.query('select lower(nombre), lower(estado) from public.alimentos group by 1, 2 having count(*) > 1');
assert.deepEqual(repetidas.rows, []);

// Los ids y valores coinciden con los de la app (data/alimentos.csv).
const csv = leer('../../data/alimentos.csv').trim().split(/\r?\n/).slice(1);
for (const [i, linea] of csv.entries()) {
  if (i < 183 || i >= 263) continue;
  const c = linea.split(',');
  const r = (await db.query('select nombre, estado, kcal_100g::float k from public.alimentos where id = $1', [i + 1])).rows[0];
  assert.deepEqual([r.nombre, r.estado, r.k], [c[1], c[2], Number(c[4])]);
}
console.log('ok - 05: 80 filas, sin duplicados, ids iguales a los de la app');
