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
  const vidas = {};
  const registro = { llamadas: [], logs: [], esperas: 0, candados: 0, reloj: 0 };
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
          registro.reloj += o.duracion || 0;
          const codigo = colaModelo.length ? colaModelo.shift() : 200;
          if (codigo === 'red') throw new Error('timeout ' + CLAVE);
          if (codigo !== 200) return http(codigo, o.cuerpoError !== undefined ? o.cuerpoError : CUERPO_SECRETO + CLAVE);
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
      put: (k, v, ttl) => { cache[k] = v; vidas[k] = ttl; },
      remove: k => { delete cache[k]; },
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
      sleep: ms => { registro.esperas++; registro.reloj += ms; },
      formatDate: () => o.hoy || '2026-12-24',
    },
  };
  vm.createContext(ctx);
  ctx.relojFalso = () => registro.reloj;
  vm.runInContext('Date.now = relojFalso;', ctx);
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
  return { ctx, props, cache, vidas, registro, modelo, enviar };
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
      alimentos: [{ nombre: 'Arroz blanco', alimento_id: 1, gramos: 100, kcal: 130, proteina_g: 2.7, carbohidratos_g: 28, grasa_g: 0.3, confianza: 'alta', ingredientes: [] }],
    });
    assert.deepEqual(t.registro.llamadas.map(l => l.url.split('/').slice(-2).join('/'))[0], 'v1/user');
    const { url, opts } = t.modelo()[0];
    const body = JSON.parse(opts.payload);
    if (prov === 'gemini') {
      assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent');
      assert.equal(opts.headers['x-goog-api-key'], CLAVE);
      assert.deepEqual(body.contents[0].parts[0], { inline_data: { mime_type: 'image/jpeg', data: 'aGVsbG8=' } });
      assert.match(body.contents[0].parts[1].text, /Tarjeta DNI.*85\.6 mm/);
      assert.match(body.contents[0].parts[1].text, /3\|Lomo saltado\|preparado\|plato\|400/);
      assert.equal(body.generationConfig.responseFormat.text.mimeType, 'APPLICATION_JSON');
      assert.equal(body.generationConfig.responseFormat.text.schema.additionalProperties, false);
      assert.deepEqual(body.generationConfig.thinkingConfig, { thinkingLevel: 'minimal' });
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

  p('ingredientes: se limpian, se recortan a 6 y suman el total de la tabla', () => {
    const ing = (nombre, extra) => Object.assign({ nombre, gramos: 30, kcal: 100, proteina_g: 2, carbohidratos_g: 10, grasa_g: 1 }, extra);
    const lista = [ing('leche|\n', { kcal: '90' }), ing('habas'), ing('azúcar'), ing(''), ing('mala', { kcal: -1 }), ing('a'), ing('b'), ing('c'), ing('d')];
    const r = crear(prov, { salida: salida([item({ alimento_id: 3, gramos: 400, ingredientes: lista })]) }).enviar();
    const a = r.alimentos[0];
    assert.deepEqual(a.ingredientes.map(i => i.nombre), ['leche', 'habas', 'azúcar', 'a', 'b', 'c']);
    for (const c of ['kcal', 'proteina_g', 'carbohidratos_g', 'grasa_g']) {
      assert.equal(Math.round(a.ingredientes.reduce((s, i) => s + i[c], 0) * 10) / 10, a[c], c);
    }
  });

  p('ingredientes sin fila de la tabla: se dejan, salvo que superen el total', () => {
    const ing = (kcal) => ({ nombre: 'x', gramos: 10, kcal, proteina_g: 0, carbohidratos_g: 0, grasa_g: 0 });
    const r = crear(prov, { salida: salida([item({ ingredientes: [ing(50), ing(50)] }), item({ ingredientes: [ing(200), ing(100)] })]) }).enviar();
    assert.deepEqual(r.alimentos.map(a => a.ingredientes.map(i => i.kcal)), [[50, 50], [74, 37]]);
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

  p('500 del proveedor: reintentos agotados y luego error', () => {
    const intentos = 2;
    const t = crear(prov, { estadosModelo: Array(intentos).fill(500) });
    fallaCon(t.enviar(), 'modelo_error');
    assert.equal(t.modelo().length, intentos); assert.equal(t.registro.esperas, intentos - 1);
  });

  p('529/429 y luego éxito; 400 no se reintenta; red caída; 401', () => {
    for (const c of prov === 'gemini' ? [429] : [429, 529]) assert.equal(crear(prov, { estadosModelo: [c] }).enviar().ok, true);
    let t = crear(prov, { estadosModelo: [400] });
    fallaCon(t.enviar(), 'modelo_error'); assert.equal(t.modelo().length, 1);
    fallaCon(crear(prov, { estadosModelo: ['red'] }).enviar(), 'modelo_error');
    fallaCon(crear(prov, { estadosModelo: [401] }).enviar(), 'config_faltante');
  });

  p('diagnóstico: registra status, reason y message saneados', () => {
    const largo = 'QUJD'.repeat(50);
    const t = crear(prov, { estadosModelo: [400], cuerpoError: { extra: CUERPO_SECRETO, error: {
      status: 'INVALID_ARGUMENT', type: 'invalid_request_error', details: [{ reason: 'MOTIVO_X' }, {}, null],
      message: 'clave ' + CLAVE + ' imagen ' + largo + ' ' + 'campo malo. '.repeat(60),
    } } });
    const r = t.enviar();
    fallaCon(r, 'modelo_error');
    assert.equal(r.aviso, 'El servicio de análisis falló (código 400). Intenta de nuevo.');
    const log = t.registro.logs.join('\n');
    assert.match(log, /estado 400 \| status: INVALID_ARGUMENT \| reason: MOTIVO_X \| message: clave \[clave\] imagen \[omitido\] campo malo/);
    assert.ok(!log.includes('QUJDQUJD') && !log.includes('aGVsbG8=') && !log.includes('Catálogo'));
    assert.equal(log.split('message: ')[1].length, 300);
  });

  p('diagnóstico: cuerpo no JSON y código en el aviso', () => {
    for (const [codigo, error] of [[401, 'config_faltante'], [403, 'config_faltante'], [404, 'config_faltante'], [429, 'modelo_error'], [503, 'modelo_error']]) {
      const t = crear(prov, { estadosModelo: Array(4).fill(codigo) });
      const r = t.enviar();
      fallaCon(r, error);
      assert.ok(r.aviso.includes('(código ' + codigo + ')'), r.aviso);
      assert.ok(t.registro.logs.some(l => l.includes('estado ' + codigo + ' | status: - | reason: - | message: -')));
    }
  });

  p('400 API_KEY_INVALID es config_faltante', () => {
    const t = crear(prov, { estadosModelo: [400], cuerpoError: { error: {
      code: 400, status: 'INVALID_ARGUMENT', message: 'API key not valid. Please pass a valid API key.',
      details: [{ '@type': 'type.googleapis.com/google.rpc.ErrorInfo', reason: 'API_KEY_INVALID' }] } } });
    const r = t.enviar();
    fallaCon(r, 'config_faltante');
    assert.equal(r.aviso, 'El proveedor rechazó la clave de API.');
    assert.equal(t.modelo().length, 1);
    assert.match(t.registro.logs.join('\n'), /reason: API_KEY_INVALID/);
  });

  p('probarProveedor: OK, sin Supabase ni contador', () => {
    const t = crear(prov, { salida: salida([]) });
    const antes = Object.assign({}, t.props);
    t.ctx.probarProveedor();
    assert.deepEqual(t.registro.logs, prov === 'gemini' ? ['Respondió el modelo gemini-3.5-flash-lite (estado 200).', 'OK'] : ['OK']);
    assert.equal(t.registro.llamadas.length, 1);
    assert.equal(t.modelo().length, 1);
    assert.deepEqual(t.props, antes);
    assert.deepEqual(t.cache, prov === 'gemini' ? { modelo_ok: 'gemini-3.5-flash-lite' } : {});
    const body = JSON.parse(t.modelo()[0].opts.payload);
    const imagen = prov === 'gemini' ? body.contents[0].parts[0].inline_data.data : body.messages[0].content[0].source.data;
    const bytes = Buffer.from(imagen, 'base64');
    assert.equal(bytes.toString('base64'), imagen);
    assert.equal(bytes.subarray(0, 3).toString('hex'), 'ffd8ff');
    assert.equal(bytes.subarray(-2).toString('hex'), 'ffd9');
    // Misma forma que un pedido real.
    const real = crear(prov);
    real.enviar({ referencia: undefined });
    const otro = JSON.parse(real.modelo()[0].opts.payload);
    assert.deepEqual(Object.keys(body), Object.keys(otro));
    assert.deepEqual(prov === 'gemini' ? [body.system_instruction, body.generationConfig] : [body.system, body.output_config],
      prov === 'gemini' ? [otro.system_instruction, otro.generationConfig] : [otro.system, otro.output_config]);
  });

  p('probarProveedor: registra el diagnóstico sin secretos', () => {
    const t = crear(prov, { estadosModelo: [400], cuerpoError: { error: { status: 'INVALID_ARGUMENT', message: 'mal ' + CLAVE } } });
    t.ctx.probarProveedor();
    const log = t.registro.logs.join('\n');
    assert.match(log, /estado 400 .*message: mal \[clave\]/);
    assert.match(log, /falló \(código 400\)/);
    assert.ok(!log.includes(CLAVE) && !t.registro.logs.includes('OK'));
  });

  p('probarProveedor no se alcanza por doGet ni doPost', () => {
    const t = crear(prov);
    let llamadas = 0;
    t.ctx.probarProveedor = () => { llamadas++; };
    t.ctx.doGet({ parameter: { funcion: 'probarProveedor' } });
    t.enviar({ funcion: 'probarProveedor' });
    t.enviar({}, JSON.stringify({ funcion: 'probarProveedor' }));
    assert.equal(llamadas, 0);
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
    assert.ok(Number(t.cache.cat3_u1) > 1);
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
const AVISO_RESPALDO = 'Se usó un modelo de respaldo; revisa las porciones.';
const modelos = t => t.modelo().map(l => l.url.match(/models\/(.+):generateContent/)[1]);
const [M1, M2] = ['gemini-3.5-flash-lite', 'gemini-3.6-flash'];
const nivel = l => (JSON.parse(l.opts.payload).generationConfig.thinkingConfig || {}).thinkingLevel;
const errorThinking = { error: { status: 'INVALID_ARGUMENT', message: 'Thinking level MINIMAL is not supported.' } };

prueba('[gemini] cada código pasajero pasa al respaldo, sin pausa, y agrega el aviso', () => {
  for (const c of [429, 500, 502, 503, 504]) {
    const t = crear('gemini', { estadosModelo: [c] });
    const r = t.enviar();
    assert.equal(r.ok, true);
    assert.equal(r.aviso, AVISO_RESPALDO);
    assert.deepEqual(modelos(t), [M1, M2]);
    assert.equal(t.registro.reloj, 0);
    assert.equal(t.cache.modelo_ok, M2);
    assert.equal(t.vidas.modelo_ok, 1800);
    assert.equal(t.cache['saturado_' + M1], [429, 503].includes(c) ? '1' : undefined);
  }
});
prueba('[gemini] sin repetición final', () => {
  const t = crear('gemini', { estadosModelo: [503, 503, 503] });
  const r = t.enviar();
  fallaCon(r, 'modelo_error');
  assert.ok(r.aviso.includes('(código 503)'));
  assert.deepEqual(modelos(t), [M1, M2]);
});
prueba('[gemini] la foto siguiente salta el saturado y empieza por el que funcionó', () => {
  const t = crear('gemini', { estadosModelo: [503] });
  t.enviar();
  assert.equal(t.vidas['saturado_' + M1], 600);
  assert.equal(t.enviar().aviso, AVISO_RESPALDO);
  assert.deepEqual(modelos(t), [M1, M2, M2]);
  // Vence la marca de saturado, pero el recordado sigue primero.
  delete t.cache['saturado_' + M1];
  delete t.vidas.modelo_ok;
  t.enviar();
  assert.equal(modelos(t).at(-1), M2);
  assert.equal(t.vidas.modelo_ok, undefined, 'no se renuevan los 30 min');
  delete t.cache.modelo_ok;
  assert.equal(t.enviar().aviso, '');
  assert.equal(modelos(t).at(-1), M1);
});
prueba('[gemini] si todos están saturados se prueban igual', () => {
  const t = crear('gemini', { estadosModelo: [429, 429] });
  fallaCon(t.enviar(), 'modelo_error');
  assert.equal(t.enviar().ok, true);
  assert.deepEqual(modelos(t), [M1, M2, M1]);
});
prueba('[gemini] un recordado fuera de la cadena se ignora y uno que falla se olvida', () => {
  let t = crear('gemini');
  t.cache.modelo_ok = 'gemini-3.8-flash';
  t.enviar();
  assert.deepEqual(modelos(t), [M1]);
  t = crear('gemini', { estadosModelo: [500, 500] });
  t.cache.modelo_ok = M2;
  fallaCon(t.enviar(), 'modelo_error');
  assert.deepEqual(modelos(t), [M2, M1]);
  assert.equal(t.cache.modelo_ok, undefined);
});
prueba('[gemini] MODELO y MODELO_RESPALDO, sin repetidos', () => {
  let t = crear('gemini', { estadosModelo: [503, 503], props: { MODELO: 'a', MODELO_RESPALDO: ' b, a ,,b' } });
  fallaCon(t.enviar(), 'modelo_error');
  assert.deepEqual(modelos(t), ['a', 'b']);
  t = crear('gemini', { estadosModelo: [503], props: { MODELO: 'gemini-3.8-flash' } });
  assert.equal(t.enviar().ok, true);
  assert.deepEqual(modelos(t), ['gemini-3.8-flash', M2]);
  assert.deepEqual(t.modelo().map(nivel), [undefined, 'minimal']);
});
prueba('[gemini] 400 por thinkingLevel: repite el mismo modelo con low', () => {
  const t = crear('gemini', { estadosModelo: [400], cuerpoError: errorThinking });
  assert.equal(t.enviar().aviso, '');
  assert.deepEqual(modelos(t), [M1, M1]);
  assert.deepEqual(t.modelo().map(nivel), ['minimal', 'low']);
  const u = crear('gemini', { estadosModelo: [400, 400], cuerpoError: errorThinking });
  fallaCon(u.enviar(), 'modelo_error');
  assert.equal(u.modelo().length, 2);
});
prueba('[gemini] 404: se salta en un respaldo, config_faltante en el principal', () => {
  let t = crear('gemini', { estadosModelo: [503, 404], props: { MODELO_RESPALDO: 'x,y' } });
  assert.equal(t.enviar().ok, true);
  assert.deepEqual(modelos(t), [M1, 'x', 'y']);
  t = crear('gemini', { estadosModelo: [404] });
  fallaCon(t.enviar(), 'config_faltante');
  assert.equal(t.modelo().length, 1);
});
prueba('[gemini] errores de la solicitud no usan más respaldos', () => {
  for (const [c, error] of [[400, 'modelo_error'], [401, 'config_faltante'], [403, 'config_faltante'], [529, 'modelo_error']]) {
    for (const previos of [[], [503]]) {
      const t = crear('gemini', { estadosModelo: [...previos, c] });
      fallaCon(t.enviar(), error);
      assert.equal(t.modelo().length, previos.length + 1);
    }
  }
});
prueba('[gemini] 200 inutilizable no pasa al respaldo', () => {
  const t = crear('gemini', { crudo: { candidates: [{ finishReason: 'MAX_TOKENS' }] } });
  fallaCon(t.enviar(), 'modelo_error');
  assert.equal(t.modelo().length, 1);
});
prueba('[gemini] pasados 25 s no empieza otro intento', () => {
  for (const [duracion, intentos] of [[24000, 2], [26000, 1]]) {
    const t = crear('gemini', { duracion, estadosModelo: [503, 503] });
    fallaCon(t.enviar(), 'modelo_error');
    assert.equal(t.modelo().length, intentos, 'duración ' + duracion);
  }
});
prueba('[gemini] el aviso de respaldo se suma a los demás', () => {
  const r = crear('gemini', { estadosModelo: [503] }).enviar({ referencia: undefined });
  assert.ok(r.aviso.startsWith('No se indicó') && r.aviso.endsWith(' ' + AVISO_RESPALDO), r.aviso);
});
prueba('[gemini] probarProveedor registra qué modelo respondió', () => {
  const t = crear('gemini', { estadosModelo: [503], salida: salida([]) });
  t.ctx.probarProveedor();
  assert.deepEqual(t.registro.logs.slice(-2), ['Respondió el modelo ' + M2 + ' (estado 200).', 'OK']);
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
