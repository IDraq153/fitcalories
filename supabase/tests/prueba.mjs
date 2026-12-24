// Pruebas del esquema sobre PGlite (PostgreSQL en memoria).
// Uso: npm install && npm test
// Para no crear node_modules aquí, copia la carpeta supabase/ a una temporal.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const leer = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8');
const stubs = leer('./stubs.sql');
const esquema = leer('../01_esquema.sql');
const datos = leer('../02_alimentos.sql');

const ANA = '11111111-1111-1111-1111-111111111111';
const BETO = '22222222-2222-2222-2222-222222222222';
const CARLA = '33333333-3333-3333-3333-333333333333';

let db = new PGlite();
let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log('ok -', nombre);
}
const filas = async (sql, p) => (await db.query(sql, p)).rows;
const uno = async (sql, p) => (await filas(sql, p))[0];

// Ejecuta fn con un rol y un usuario, como lo haría la API.
async function como(rol, usuario, fn) {
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [usuario ?? '']);
  await db.exec(`set role ${rol}`);
  try {
    return await fn();
  } finally {
    await db.exec('reset role');
    await db.query(`select set_config('request.jwt.claim.sub', '', false)`);
  }
}
const ana = (fn) => como('authenticated', ANA, fn);
const beto = (fn) => como('authenticated', BETO, fn);
const anon = (fn) => como('anon', null, fn);
const falla = (promesa, patron) => assert.rejects(promesa, patron);
const guardar = async (comida, alimentos) =>
  (await uno('select public.guardar_comida($1::jsonb, $2::jsonb) as id',
    [JSON.stringify(comida), JSON.stringify(alimentos)])).id;

await db.exec(stubs);
// Ana existe antes del esquema (prueba del relleno para usuarios previos).
await db.query('insert into auth.users (id) values ($1)', [ANA]);

await prueba('01 y 02 se ejecutan dos veces sin errores', async () => {
  await db.exec(esquema);
  await db.exec(datos);
  await ana(() => db.query(`update public.objetos_referencia set largo_mm = 210 where codigo = 'tenedor'`));
  await db.exec(esquema);
  await db.exec(datos);
});

await prueba('151 filas: 115 alimentos y 36 platos, ids 1..151', async () => {
  const r = await uno(`select count(*)::int n, count(*) filter (where tipo='alimento')::int a,
    count(*) filter (where tipo='plato')::int p, min(id)::int mi, max(id)::int ma from public.alimentos`);
  assert.deepEqual(r, { n: 151, a: 115, p: 36, mi: 1, ma: 151 });
  const b = await uno(`select count(*)::int n from public.alimentos
    where base is distinct from case tipo when 'alimento' then '100g' else 'porcion' end`);
  assert.equal(b.n, 0);
  const x = await uno(`select nombre, kcal_porcion::int k, grasa_g::int g from public.alimentos where id = 116`);
  assert.deepEqual(x, { nombre: 'Pollo a la brasa 1/4 con papas y ensalada', k: 1150, g: 65 });
  const s = await uno(`select nextval(pg_get_serial_sequence('public.alimentos','id'))::int n`);
  assert.equal(s.n, 152);
});

await prueba('objetos por usuario (previo y nuevo) y la edición sobrevive', async () => {
  await db.query('insert into auth.users (id) values ($1)', [BETO]);
  for (const u of [ana, beto]) {
    const r = await u(() => filas('select codigo, largo_mm::float l, ancho_mm::float a from public.objetos_referencia order by codigo'));
    assert.deepEqual(r.map((f) => f.codigo), ['cuchara', 'moneda_1_sol', 'tarjeta_dni', 'tenedor']);
    assert.deepEqual([r[2].l, r[2].a, r[1].l], [85.6, 53.98, 25.5]);
    assert.equal(r[3].l, u === ana ? 210 : 200);
  }
});

await prueba('anon lee el catálogo y nada más', async () => {
  await anon(async () => {
    assert.equal((await uno('select count(*)::int n from public.alimentos')).n, 151);
    for (const t of ['objetos_referencia', 'comidas', 'comida_alimentos']) {
      await falla(db.query(`select * from public.${t}`), /permission denied/);
      await falla(db.query(`delete from public.${t}`), /permission denied/);
    }
    await falla(db.query(`select public.guardar_comida('{}'::jsonb, '[]'::jsonb)`), /permission denied/);
  });
});

await prueba('el catálogo es de solo lectura para anon y authenticated', async () => {
  for (const u of [anon, ana]) {
    await u(async () => {
      await falla(db.query(`update public.alimentos set nombre = 'x'`), /permission denied/);
      await falla(db.query('delete from public.alimentos'), /permission denied/);
      await falla(db.query(`insert into public.alimentos (tipo,nombre,porcion_g,kcal_100g,kcal_porcion) values ('plato','x',1,1,1)`), /permission denied/);
    });
  }
});

await prueba('las funciones internas no se pueden llamar desde la API', async () => {
  await ana(() => falla(db.query('select public.sembrar_objetos_referencia($1)', [BETO]), /permission denied/));
});

const objeto = async (u) => (await u(() => uno(`select id from public.objetos_referencia where codigo='tenedor'`))).id;
const refAna = await objeto(ana);
const refBeto = await objeto(beto);
const cliente = 'aaaaaaaa-0000-0000-0000-000000000001';
const comida = {
  client_id: cliente, user_id: BETO, fecha: '2026-12-24T13:00:00-05:00', tipo: 'almuerzo',
  miniatura: 'data:image/jpeg;base64,AAAA', kcal: 800, proteina_g: 38, carbohidratos_g: 85, grasa_g: 30,
  confianza: 'media', referencia_id: refAna, referencia_detectada: true,
};
const items = [
  { alimento_id: 2, nombre: 'Arroz', gramos: 200, kcal: 230, confianza: 'alta' },
  { alimento_id: null, nombre: 'Salsa', gramos: 30, kcal: 40 },
];
let idAna;

await prueba('guardar_comida guarda, ignora user_id y numera en orden', async () => {
  idAna = await ana(() => guardar(comida, items));
  const c = await uno('select user_id, referencia_id from public.comidas where id=$1', [idAna]);
  assert.deepEqual(c, { user_id: ANA, referencia_id: refAna });
  const i = await filas('select nombre, orden, user_id from public.comida_alimentos where comida_id=$1 order by orden', [idAna]);
  assert.deepEqual(i, [{ nombre: 'Arroz', orden: 0, user_id: ANA }, { nombre: 'Salsa', orden: 1, user_id: ANA }]);
});

await prueba('reintentar no duplica y reemplaza los alimentos', async () => {
  assert.equal(await ana(() => guardar(comida, items)), idAna);
  assert.equal((await uno('select count(*)::int n from public.comidas')).n, 1);
  assert.equal((await uno('select count(*)::int n from public.comida_alimentos')).n, 2);
  const { fecha, ...sinFecha } = comida;
  await ana(() => guardar({ ...sinFecha, kcal: 500 }, [items[1]]));
  const c = await uno(`select kcal::int k, fecha = $2::timestamptz as misma from public.comidas where id=$1`, [idAna, fecha]);
  assert.deepEqual(c, { k: 500, misma: true });
  assert.equal((await uno('select count(*)::int n from public.comida_alimentos')).n, 1);
});

await prueba('es atómico: un alimento inválido no deja cambios', async () => {
  await ana(() => falla(guardar({ ...comida, kcal: 999 }, [items[0], { nombre: 'x', gramos: -1 }]), /check constraint/));
  assert.equal((await uno('select kcal::int k from public.comidas where id=$1', [idAna])).k, 500);
  assert.equal((await uno('select count(*)::int n from public.comida_alimentos')).n, 1);
  await ana(() => falla(guardar({ ...comida, client_id: null }, []), /client_id/));
  await ana(() => falla(guardar({ ...comida, tipo: 'lonche' }, []), /check constraint/));
  await ana(() => falla(guardar(comida, {}), /arreglo/));
});

await prueba('referencia ajena o inexistente queda en null; alimento_id inexistente también', async () => {
  for (const [n, ref] of [[2, refBeto], [3, '99999999-9999-9999-9999-999999999999']]) {
    const id = await ana(() => guardar({ ...comida, client_id: cliente.slice(0, -1) + n, referencia_id: ref },
      [{ alimento_id: 9999, nombre: 'x' }]));
    assert.equal((await uno('select referencia_id r from public.comidas where id=$1', [id])).r, null);
    assert.equal((await uno('select alimento_id a from public.comida_alimentos where comida_id=$1', [id])).a, null);
  }
});

await prueba('referencia ajena rechazada al escribir directo en la tabla', async () => {
  await ana(async () => {
    await falla(db.query(`insert into public.comidas (client_id, tipo, referencia_id) values (gen_random_uuid(), 'cena', $1)`, [refBeto]), /row-level security/);
    await falla(db.query('update public.comidas set referencia_id=$1 where id=$2', [refBeto, idAna]), /row-level security/);
  });
});

await prueba('aislamiento RLS entre dos usuarios', async () => {
  await beto(async () => {
    for (const t of ['comidas', 'comida_alimentos']) {
      assert.equal((await filas(`select * from public.${t}`)).length, 0);
      assert.equal((await db.query(`update public.${t} set kcal = 1`)).affectedRows, 0);
      assert.equal((await db.query(`delete from public.${t}`)).affectedRows, 0);
    }
    assert.equal((await db.query('delete from public.objetos_referencia where user_id=$1', [ANA])).affectedRows, 0);
    await falla(db.query(`insert into public.comidas (user_id, client_id, tipo) values ($1, gen_random_uuid(), 'cena')`, [ANA]), /row-level security/);
    await falla(db.query(`insert into public.comida_alimentos (comida_id, nombre) values ($1, 'x')`, [idAna]), /foreign key/);
    await falla(db.query(`insert into public.comida_alimentos (comida_id, user_id, nombre) values ($1, $2, 'x')`, [idAna, ANA]), /row-level security/);
    await falla(db.query(`insert into public.objetos_referencia (user_id, codigo, nombre, largo_mm, ancho_mm) values ($1,'z','z',1,1)`, [ANA]), /row-level security/);
  });
  await ana(() => falla(db.query('update public.comidas set user_id=$1 where id=$2', [BETO, idAna]), /row-level security|foreign key/));
  // El mismo client_id en otro usuario crea otra comida.
  const idBeto = await beto(() => guardar({ ...comida, referencia_id: refBeto }, items));
  assert.notEqual(idBeto, idAna);
});

await prueba('sin sesión (authenticated sin uid) no guarda', async () => {
  await como('authenticated', null, () => falla(guardar(comida, []), /iniciar sesión/));
});

await prueba('updated_at, borrado de referencia y cascadas', async () => {
  const antes = (await uno('select updated_at u from public.comidas where id=$1', [idAna])).u;
  await new Promise((r) => setTimeout(r, 20));
  await ana(() => db.query('delete from public.objetos_referencia where id=$1', [refAna]));
  const c = await uno('select referencia_id r, updated_at u from public.comidas where id=$1', [idAna]);
  assert.equal(c.r, null);
  assert.ok(c.u > antes);
  await ana(() => db.query('delete from public.comidas where id=$1', [idAna]));
  assert.equal((await uno('select count(*)::int n from public.comida_alimentos where comida_id=$1', [idAna])).n, 0);
  await db.query('delete from auth.users where id=$1', [ANA]);
  assert.equal((await uno('select count(*)::int n from public.comidas where user_id=$1', [ANA])).n, 0);
});

await prueba('funciona si la tabla alimentos ya se creó con el SQL del documento', async () => {
  await db.close();
  db = new PGlite();
  await db.exec(stubs);
  await db.exec(`create table public.alimentos (
    id bigint generated always as identity primary key, tipo text not null, nombre text not null,
    estado text, porcion_g numeric not null, kcal_100g numeric not null, kcal_porcion numeric not null,
    proteina_g numeric, carbohidratos_g numeric, grasa_g numeric, base text, fuente text);
    alter table public.alimentos enable row level security;
    create policy "lectura publica" on public.alimentos for select using (true);`);
  await db.exec(esquema);
  await db.exec(datos);
  await db.exec(datos);
  assert.equal((await uno('select count(*)::int n from public.alimentos')).n, 151);
  await db.query('insert into auth.users (id) values ($1)', [CARLA]);
  assert.equal((await uno('select count(*)::int n from public.objetos_referencia')).n, 4);
});

await db.close();
console.log(`\n${total} pruebas superadas`);
