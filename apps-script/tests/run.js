'use strict';
// Pruebas sin dependencias: node tests/run.js
// Carga los .gs en un contexto vm con servicios de Apps Script simulados. No llama a ninguna API real.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert/strict');

const RAIZ = path.join(__dirname, '..');
const FUENTES = ['Code.gs', 'Modelos.gs'].map(f => [f, fs.readFileSync(path.join(RAIZ, f), 'utf8')]);
const CLAVE = 'clave-api-SECRETA';
const TOKEN = 'token.usuario.SECRETO';
const CUERPO_SECRETO = 'CUERPO-CRUDO-DEL-PROVEEDOR';

const fila = (id, tipo, nombre, estado, porcion_g, kcal_100g, kcal_porcion, p, c, g, base) =>
  ({ id, tipo, nombre, estado, porcion_g, kcal_100g, kcal_porcion, proteina_g: p, carbohidratos_g: c, grasa_g: g, base, fuente: 'prueba' });
const CATALOGO = [
  fila(1, 'alimento', 'Arroz blanco', 'cocido', 150, 130, null, 2.7, 28, 0.3, '100g'),
  fila(2, 'alimento', 'Pollo, pulpa', 'crudo', 120, 120, null, 22, 0, 3, '100g'),
  fila(3, 'plato', 'Lomo saltado', 'preparado', 400, null, 600, 30, 60, 25, 'porcion'),
  fila(4, 'alimento', 'Aceite vegetal', 'crudo', 10, 884, null, 0, 0, 100, '100g'),
  fila(5, 'alimento', 'Zanahoria', 'cruda', 80, 41, null, 0.9, 10, 0.2, '100g'),
];

const item = (extra) => Object.assign({
  nombre: 'algo', alimento_id: 0, gramos: 100, preparacion: 'cocido',
  kcal: 111, proteina_g: 11, carbohidratos_g: 12, grasa_g: 13, confianza: 'alta',
}, extra);
const salida = (alimentos, extra) => Object.assign({ alimentos, referencia_detectada: true, confianza: 'alta', aviso: '' }, extra);

const respuestaModelo = {
  gemini: (texto) => ({ candidates: [{ finishReason: 'STOP', content: { parts: [{ thought: true, text: 'pensando' }, { text: texto }] } }] }),
  claude: (texto) => ({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: texto }] }),
};

function crear(proveedor, opciones = {}) {
  const o = Object.assign({ salida: salida([item({ alimento_id: 1 })]), catalogo: CATALOGO }, opciones);
  const props = Object.assign({
    PROVEEDOR: proveedor, CLAVE_API: CLAVE, SUPABASE_URL: 'https://x.supabase.co/',
    SUPABASE_CLAVE_PUBLICA: 'sb_publishable_abc',
  }, o.props);
  const cache = {};
  const registro = { llamadas: [], logs: [], esperas: 0, candados: 0 };
  const http = (codigo, cuerpo) => ({
    getResponseCode: () => codigo,
    getContentText: () => typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo),
  });
  const colaModelo = [...(o.estadosModelo || [])];
  const log = (...a) => registro.logs.push(a.join(' '));
  const ctx = {
    console: { log, warn: log, error: log },
    UrlFetchApp: {
      fetch(url, opts) {
        registro.llamadas.push({ url, opts });
        assert.equal(opts.muteHttpExceptions, true);
        if (url.endsWith('/auth/v1/user')) {
          return http(o.estadoAuth || 200, o.estadoAuth ? { msg: CUERPO_SECRETO } : { id: 'u1', email: 'Yo@Correo.pe' });
        }
        if (url.includes('/rest/v1/alimentos')) return http(o.estadoRest || 200, o.catalogo);
        if (url.includes('googleapis') || url.includes('anthropic')) {
          const codigo = colaModelo.length ? colaModelo.shift() : 200;
          if (codigo === 'red') throw new Error('timeout ' + CLAVE);
          if (codigo !== 200) return http(codigo, CUERPO_SECRETO + CLAVE);
          if (o.crudo !== undefined) return http(200, o.crudo);
          const texto = typeof o.salida === 'string' ? o.salida : JSON.stringify(o.salida);
          return http(200, respuestaModelo[url.includes('googleapis') ? 'gemini' : 'claude'](texto));
        }
        throw new Error('URL inesperada: ' + url);
      },
    },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: k => (k in props ? props[k] : null),
      setProperty: (k, v) => { props[k] = String(v); },
      deleteProperty: k => { delete props[k]; },
      getProperties: () => Object.assign({}, props),
    }) },
    CacheService: { getScriptCache: () => ({
      get: k => (k in cache ? cache[k] : null),
      getAll: ks => Object.fromEntries(ks.filter(k => k in cache).map(k => [k, cache[k]])),
      putAll: (obj, ttl) => {
        assert.equal(ttl, 21600);
        for (const v of Object.values(obj)) assert.ok(Buffer.byteLength(v) <= 100 * 1024, 'valor de caché > 100 KB');
        Object.assign(cache, obj);
      },
    }) },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: t => ({ texto: t, mime: null, setMimeType(m) { this.mime = m; return this; } }),
    },
    LockService: { getScriptLock: () => ({
      tryLock: () => { registro.candados++; return true; },
      releaseLock: () => { registro.candados--; },
    }) },
    Utilities: {
      sleep: () => { registro.esperas++; },
      formatDate: () => o.hoy || '2026-12-24',
    },
  };
  vm.createContext(ctx);
  for (const [nombre, codigo] of FUENTES) vm.runInContext(codigo, ctx, { filename: nombre });
  const modelo = () => registro.llamadas.filter(l => /googleapis|anthropic/.test(l.url));
  const enviar = (cambios = {}, crudo) => {
    const cuerpo = crudo !== undefined ? crudo : JSON.stringify(Object.assign({
      token: TOKEN, imagen_base64: 'aGVsbG8=', mime: 'image/jpeg',
      referencia: { id: 1, nombre: 'Tarjeta DNI', largo_mm: 85.6, ancho_mm: 54 },
    }, cambios));
    const res = ctx.doPost({ postData: { contents: cuerpo, type: 'text/plain' } });
    assert.equal(res.mime, 'application/json');
    const json = JSON.parse(res.texto);
    assert.deepEqual(Object.keys(json), ['ok', 'error', 'alimentos', 'referencia_detectada', 'confianza', 'aviso']);
    const visible = res.texto + registro.logs.join('\n');
    for (const s of [CLAVE, TOKEN, CUERPO_SECRETO]) assert.ok(!visible.includes(s), 'fuga: ' + s);
    assert.equal(registro.candados, 0, 'candado sin liberar');
    return json;
  };
  return { ctx, props, cache, registro, modelo, enviar };
}

const pruebas = [];
const prueba = (nombre, fn) => pruebas.push([nombre, fn]);
const fallaCon = (r, codigo) => {
  assert.equal(r.ok, false);
  assert.equal(r.error, codigo);
  assert.deepEqual(r.alimentos, []);
  assert.ok(r.aviso);
};

for (const prov of ['gemini', 'claude']) {
  const p = (nombre, fn) => prueba(`[${prov}] ${nombre}`, () => fn(prov));

  p('camino feliz y forma de la petición', () => {
    const t = crear(prov);
    const r = t.enviar();
    assert.deepEqual(r, {
      ok: true, error: null, referencia_detectada: true, confianza: 'alta', aviso: '',
      alimentos: [{ nombre: 'Arroz blanco', alimento_id: 1, gramos: 100, kcal: 130, proteina_g: 2.7, carbohidratos_g: 28, grasa_g: 0.3, confianza: 'alta' }],
    });
    assert.deepEqual(t.registro.llamadas.map(l => l.url.split('/').slice(-2).join('/'))[0], 'v1/user');
    const { url, opts } = t.modelo()[0];
    const body = JSON.parse(opts.payload);
    if (prov === 'gemini') {
      assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent');
      assert.equal(opts.headers['x-goog-api-key'], CLAVE);
      assert.deepEqual(body.contents[0].parts[0], { inline_data: { mime_type: 'image/jpeg', data: 'aGVsbG8=' } });
      assert.match(body.contents[0].parts[1].text, /Tarjeta DNI.*85\.6 mm/);
      assert.match(body.contents[0].parts[1].text, /3\|Lomo saltado\|preparado\|plato\|400/);
      assert.equal(body.generationConfig.responseFormat.text.mimeType, 'APPLICATION_JSON');
      assert.equal(body.generationConfig.responseFormat.text.schema.additionalProperties, false);
    } else {
      assert.equal(url, 'https://api.anthropic.com/v1/messages');
      assert.equal(opts.headers['x-api-key'], CLAVE);
      assert.equal(opts.headers['anthropic-version'], '2026-10-21');
      assert.equal(opts.headers['anthropic-beta'], 'server-side-fallback-2026-07-01');
      assert.equal(body.model, 'claude-opus-5-6');
      assert.equal(body.max_tokens, 8000);
      assert.equal(body.fallbacks, 'default');
      assert.equal(body.output_config.effort, 'medium');
      assert.equal(body.output_config.format.type, 'json_schema');
      assert.ok(!('temperature' in body) && !('thinking' in body));
      assert.equal(body.messages[0].content[0].source.data, 'aGVsbG8=');
    }
  });

  p('tabla: alimento por 100 g y plato por porción', () => {
    const r = crear(prov, { salida: salida([item({ alimento_id: 1, gramos: 250 }), item({ alimento_id: 3, gramos: 500 })]) }).enviar();
    assert.deepEqual(r.alimentos.map(a => [a.kcal, a.proteina_g, a.carbohidratos_g, a.grasa_g]),
      [[325, 6.8, 70, 0.8], [750, 37.5, 75, 31.3]]);
  });

  p('regla x1.3 solo para carne cruda cocida o frita', () => {
    const r = crear(prov, { salida: salida([
      item({ alimento_id: 2, preparacion: 'cocido' }), item({ alimento_id: 2, preparacion: 'frito' }),
      item({ alimento_id: 2, preparacion: 'crudo' }), item({ alimento_id: 5, preparacion: 'cocido' }),
      item({ alimento_id: 4, gramos: 10, preparacion: 'no_aplica' }),
    ]) }).enviar();
    assert.deepEqual(r.alimentos.map(a => a.kcal), [156, 156, 120, 41, 88]);
    assert.deepEqual([r.alimentos[0].proteina_g, r.alimentos[0].grasa_g], [28.6, 3.9]);
  });

  p('referencia no detectada o no enviada baja la confianza', () => {
    let r = crear(prov, { salida: salida([item({})], { referencia_detectada: false }) }).enviar();
    assert.equal(r.ok, true); assert.equal(r.referencia_detectada, false); assert.equal(r.confianza, 'baja');
    assert.match(r.aviso, /No se vio el objeto de referencia/);
    r = crear(prov).enviar({ referencia: undefined });
    assert.equal(r.referencia_detectada, false); assert.equal(r.confianza, 'baja');
    assert.match(r.aviso, /No se indicó/);
  });

  p('id desconocido conserva el estimado del modelo', () => {
    const r = crear(prov, { salida: salida([item({ alimento_id: 999, nombre: 'Huancaína' }), item({ nombre: 'Ají' })]) }).enviar();
    assert.deepEqual(r.alimentos.map(a => [a.nombre, a.alimento_id, a.kcal]), [['Huancaína', null, 111], ['Ají', null, 111]]);
  });

  p('token inválido: no se llama al modelo ni se cuenta uso', () => {
    const t = crear(prov, { estadoAuth: 401 });
    fallaCon(t.enviar(), 'no_autorizado');
    assert.equal(t.modelo().length, 0);
    assert.equal(t.registro.llamadas.length, 1);
    assert.ok(!('USO_N_u1' in t.props));
  });

  p('token ausente o con saltos de línea', () => {
    const t = crear(prov);
    fallaCon(t.enviar({ token: '' }), 'no_autorizado');
    fallaCon(t.enviar({ token: 'a\r\nX-Mal: 1' }), 'no_autorizado');
    assert.equal(t.registro.llamadas.length, 0);
  });

  p('correo no permitido / permitido sin distinguir mayúsculas', () => {
    const t = crear(prov, { props: { CORREOS_PERMITIDOS: 'otro@correo.pe' } });
    fallaCon(t.enviar(), 'no_autorizado');
    assert.equal(t.modelo().length, 0);
    assert.equal(crear(prov, { props: { CORREOS_PERMITIDOS: 'a@b.pe, yo@correo.pe' } }).enviar().ok, true);
  });

  p('límite diario y limpieza de contadores viejos', () => {
    const t = crear(prov, { props: { LIMITE_DIARIO: '2', USO_FECHA: '2026-12-23', USO_N_u1: '2', USO_N_viejo: '7' } });
    assert.equal(t.enviar().ok, true);
    assert.ok(!('USO_N_viejo' in t.props));
    assert.equal(t.enviar().ok, true);
    fallaCon(t.enviar(), 'limite_diario');
    assert.equal(t.modelo().length, 2);
    assert.equal(t.props.USO_N_u1, '2');
  });

  p('imagen demasiado grande y pedidos inválidos, sin llamadas externas', () => {
    const t = crear(prov);
    fallaCon(t.enviar({ imagen_base64: 'A'.repeat(4000004) }), 'imagen_muy_grande');
    fallaCon(t.enviar({}, 'x'.repeat(4200000)), 'imagen_muy_grande');
    fallaCon(t.enviar({ imagen_base64: '' }), 'solicitud_invalida');
    fallaCon(t.enviar({ imagen_base64: 'data:image/jpeg;base64,AAAA' }), 'solicitud_invalida');
    fallaCon(t.enviar({ mime: 'image/heic' }), 'solicitud_invalida');
    fallaCon(t.enviar({}, 'no es json'), 'solicitud_invalida');
    fallaCon(t.enviar({}, 'null'), 'solicitud_invalida');
    assert.equal(t.registro.llamadas.length, 0);
    assert.equal(t.enviar({ imagen_base64: 'A'.repeat(4000000) }).ok, true);
  });

  p('respuesta del modelo mal formada', () => {
    for (const o of [{ salida: 'esto no es JSON' }, { salida: '{"alimentos":"x"}' }, { crudo: CUERPO_SECRETO },
      { crudo: {} }, { salida: salida([item({ gramos: -5 }), item({ kcal: null })]) },
      { crudo: prov === 'gemini' ? { candidates: [{ finishReason: 'MAX_TOKENS' }] } : { stop_reason: 'max_tokens', content: [] } }]) {
      fallaCon(crear(prov, o).enviar(), 'modelo_error');
    }
  });

  p('descarta ítems inválidos, recorta a 8 y acota', () => {
    let r = crear(prov, { salida: salida([item({ gramos: 'mucho' }), item({ grasa_g: -1 }), item({ gramos: 99999, kcal: 1e9 })]) }).enviar();
    assert.deepEqual(r.alimentos.map(a => [a.gramos, a.kcal]), [[3000, 5000]]);
    assert.match(r.aviso, /omitió/);
    r = crear(prov, { salida: salida(Array.from({ length: 12 }, () => item({}))) }).enviar();
    assert.equal(r.alimentos.length, 8);
  });

  p('sin comida: ok con lista vacía y aviso', () => {
    const r = crear(prov, { salida: salida([]) }).enviar();
    assert.equal(r.ok, true); assert.deepEqual(r.alimentos, []); assert.match(r.aviso, /No se encontró comida/);
  });

  p('500 del proveedor: un reintento y luego error', () => {
    const t = crear(prov, { estadosModelo: [500, 500] });
    fallaCon(t.enviar(), 'modelo_error');
    assert.equal(t.modelo().length, 2); assert.equal(t.registro.esperas, 1);
  });

  p('529/429 y luego éxito; 400 no se reintenta; red caída; 401', () => {
    for (const c of [429, 529]) assert.equal(crear(prov, { estadosModelo: [c] }).enviar().ok, true);
    let t = crear(prov, { estadosModelo: [400] });
    fallaCon(t.enviar(), 'modelo_error'); assert.equal(t.modelo().length, 1);
    fallaCon(crear(prov, { estadosModelo: ['red'] }).enviar(), 'modelo_error');
    fallaCon(crear(prov, { estadosModelo: [401] }).enviar(), 'config_faltante');
  });

  p('falta configuración', () => {
    for (const props of [{ CLAVE_API: '' }, { PROVEEDOR: 'otro' }, { SUPABASE_URL: '' }, { SUPABASE_CLAVE_PUBLICA: 'sb_secret_x' }]) {
      const t = crear(prov, { props });
      fallaCon(t.enviar(), 'config_faltante');
      assert.equal(t.registro.llamadas.length, 0);
    }
  });

  p('fallos de Supabase y tabla vacía', () => {
    fallaCon(crear(prov, { estadoAuth: 500 }).enviar(), 'modelo_error');
    fallaCon(crear(prov, { estadoRest: 404 }).enviar(), 'config_faltante');
    fallaCon(crear(prov, { estadoRest: 500 }).enviar(), 'modelo_error');
    const r = crear(prov, { catalogo: [] }).enviar();
    assert.equal(r.ok, true); assert.match(r.aviso, /vacía/);
  });

  p('la tabla grande se guarda en caché por trozos y se reutiliza', () => {
    const grande = Array.from({ length: 1000 }, (_, i) => fila(i + 1, 'alimento', 'Ñandú ñoño número ' + i, 'cocido', 100, 100, null, 1, 1, 1, '100g'));
    const t = crear(prov, { catalogo: grande });
    assert.equal(t.enviar().ok, true);
    assert.equal(t.enviar().ok, true);
    assert.ok(Number(t.cache.cat1_u1) > 1);
    assert.equal(t.registro.llamadas.filter(l => l.url.includes('/rest/')).length, 1);
  });
}

prueba('[claude] haiku: sin respaldo ni beta; 5.5 con effort, 4.5 sin él', () => {
  for (const [modelo, effort] of [['claude-haiku-5-5', 'medium'], ['claude-haiku-4-5', undefined]]) {
    const t = crear('claude', { props: { MODELO: modelo } });
    assert.equal(t.enviar().ok, true);
    const { opts } = t.modelo()[0];
    const body = JSON.parse(opts.payload);
    assert.ok(!('anthropic-beta' in opts.headers) && !('fallbacks' in body));
    assert.equal(body.output_config.effort, effort);
  }
});
prueba('[claude] rechazo (refusal)', () => {
  fallaCon(crear('claude', { crudo: { stop_reason: 'refusal', content: [] } }).enviar(), 'modelo_error');
});
prueba('[claude] con respaldo se usa solo el texto posterior a la marca', () => {
  const content = [{ type: 'text', text: '{"alimentos":[' }, { type: 'fallback' }, { type: 'text', text: JSON.stringify(salida([item({})])) }];
  assert.equal(crear('claude', { crudo: { stop_reason: 'end_turn', content } }).enviar().ok, true);
});
prueba('doGet', () => {
  assert.deepEqual(JSON.parse(crear('gemini').ctx.doGet().texto), { ok: true, servicio: 'larper-calories' });
});

let fallos = 0;
for (const [nombre, fn] of pruebas) {
  try { fn(); console.log('ok    ' + nombre); }
  catch (err) { fallos++; console.log('FALLA ' + nombre + '\n      ' + err.stack.split('\n').slice(0, 6).join('\n      ')); }
}
console.log(`\n${pruebas.length - fallos}/${pruebas.length} pruebas pasaron`);
process.exitCode = fallos ? 1 : 0;
