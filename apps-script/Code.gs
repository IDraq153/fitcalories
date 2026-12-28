/**
 * larper-calories: intermediario entre la PWA y la API de visión.
 * La clave de la API vive solo en las Propiedades del script.
 *
 * Propiedades: PROVEEDOR ('gemini' | 'claude'), MODELO (opcional), CLAVE_API,
 * SUPABASE_URL, SUPABASE_CLAVE_PUBLICA, CORREOS_PERMITIDOS (opcional),
 * MODELO_RESPALDO (opcional, solo gemini: modelos separados por comas),
 * LIMITE_DIARIO (opcional, 50 por usuario y día).
 */

const MAX_BASE64 = 4000000;
const MAX_CUERPO = 4100000;
const MAX_ALIMENTOS = 8;
const MAX_INGREDIENTES = 6;
const LIMITE_POR_DEFECTO = 50;
const CACHE_SEGUNDOS = 21600; // 6 horas
const CACHE_TROZO = 30000; // caracteres; queda bajo los 100 KB por valor
const FACTOR_COCCION = 1.3;
// JPEG liso de 32x32 px, solo para probarProveedor.
const IMAGEN_PRUEBA =
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19i' +
  'Z2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2Nj' +
  'Y2NjY2NjY2P/wAARCAAgACADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUF' +
  'BAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVW' +
  'V1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi' +
  '4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAEC' +
  'AxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVm' +
  'Z2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq' +
  '8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDcooornNgooooAKKKKACiiigD/2Q==';

// Filas de carne y pescado cuyos valores en la tabla son del alimento CRUDO.
const CARNES_CRUDAS = [
  'Pollo, pulpa', 'Res, pulpa', 'Cerdo sin hueso', 'Hígado de res', 'Bonito', 'Jurel', 'Caballa',
  'Perico', 'Pota', 'Carne molida de res (80/20)', 'Muslo de pollo con piel', 'Salmón',
  'Langostino o camarón', 'Conchas de abanico'
];

function doGet() {
  return json_({ ok: true, servicio: 'larper-calories' });
}

function doPost(e) {
  try {
    return json_(procesar_(e));
  } catch (err) {
    if (err && err.codigo) return json_(respuestaError_(err.codigo, err.aviso));
    // No se registra el mensaje: podría contener datos sensibles.
    console.error('Error interno: ' + (err && err.name ? err.name : 'desconocido'));
    return json_(respuestaError_('modelo_error', 'Ocurrió un error interno. Intenta de nuevo.'));
  }
}

function procesar_(e) {
  const config = leerConfig_();
  const pedido = leerPedido_(e);
  const usuario = validarToken_(config, pedido.token);
  validarCorreo_(config, usuario);
  contarUso_(config, usuario.id);
  const catalogo = cargarCatalogo_(config, pedido.token, usuario.id);
  const salida = llamarModelo_(config, {
    imagen: pedido.imagen,
    mime: pedido.mime,
    sistema: instruccionSistema_(),
    texto: textoUsuario_(pedido.referencia, catalogo),
    esquema: esquemaRespuesta_()
  });
  const resultado = calcular_(salida, catalogo, pedido.referencia);
  if (config.usoRespaldo) {
    resultado.aviso = [resultado.aviso, 'Se usó un modelo de respaldo; revisa las porciones.'].filter(Boolean).join(' ');
  }
  return resultado;
}

/* ---------- Utilidades ---------- */

function json_(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto))
    .setMimeType(ContentService.MimeType.JSON);
}

function respuestaError_(codigo, aviso) {
  return { ok: false, error: codigo, alimentos: [], referencia_detectada: false, confianza: 'baja', aviso: aviso };
}

function fallo_(codigo, aviso) {
  const err = new Error(codigo);
  err.codigo = codigo;
  err.aviso = aviso;
  throw err;
}

function limpiarTexto_(valor, max) {
  if (typeof valor !== 'string') return '';
  return valor.replace(/[\u0000-\u001f\u007f\u2028\u2029|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

/** Número finito y no negativo, o null. */
function numero_(valor) {
  if (typeof valor === 'string' && valor.trim() !== '') valor = Number(valor);
  return typeof valor === 'number' && isFinite(valor) && valor >= 0 ? valor : null;
}

/* ---------- Configuración y pedido ---------- */

function leerConfig_() {
  const props = PropertiesService.getScriptProperties();
  const leer = function (nombre) { return String(props.getProperty(nombre) || '').trim(); };
  const config = {
    proveedor: leer('PROVEEDOR').toLowerCase(),
    modelo: leer('MODELO'),
    respaldo: leer('MODELO_RESPALDO').split(',').map(function (m) { return m.trim(); }).filter(Boolean),
    claveApi: leer('CLAVE_API'),
    supabaseUrl: leer('SUPABASE_URL').replace(/\/+$/, ''),
    clavePublica: leer('SUPABASE_CLAVE_PUBLICA'),
    correos: leer('CORREOS_PERMITIDOS').toLowerCase().split(',')
      .map(function (c) { return c.trim(); }).filter(Boolean),
    limite: LIMITE_POR_DEFECTO
  };
  const limite = leer('LIMITE_DIARIO');
  if (/^\d+$/.test(limite)) config.limite = Number(limite);

  const faltan = [];
  if (config.proveedor !== 'gemini' && config.proveedor !== 'claude') faltan.push('PROVEEDOR');
  if (!config.claveApi) faltan.push('CLAVE_API');
  if (!/^https:\/\//.test(config.supabaseUrl)) faltan.push('SUPABASE_URL');
  // Una clave secreta de Supabase se saltaría las reglas RLS: se rechaza.
  if (!config.clavePublica || /^sb_secret_/.test(config.clavePublica)) faltan.push('SUPABASE_CLAVE_PUBLICA');
  if (faltan.length) {
    fallo_('config_faltante', 'Falta configurar en el servidor: ' + faltan.join(', ') + '.');
  }
  return config;
}

/** Ejecutar a mano desde el editor para autorizar el script y revisar las propiedades. */
function revisarConfiguracion() {
  try {
    const config = leerConfig_();
    const r = UrlFetchApp.fetch(config.supabaseUrl + '/auth/v1/health', {
      headers: { apikey: config.clavePublica }, muteHttpExceptions: true
    });
    console.log('Configuración completa. Supabase respondió con estado ' + r.getResponseCode() + '.');
  } catch (err) {
    console.log(err && err.aviso ? err.aviso : 'No se pudo conectar con Supabase.');
  }
}

/**
 * Ejecutar a mano desde el editor: envía al proveedor un pedido real con una imagen de prueba.
 * No usa datos de usuarios, Supabase ni el contador diario. Gasta una solicitud de la cuota.
 */
function probarProveedor() {
  try {
    const config = leerConfig_();
    const salida = llamarModelo_(config, {
      imagen: IMAGEN_PRUEBA,
      mime: 'image/jpeg',
      sistema: instruccionSistema_(),
      texto: textoUsuario_(null, []),
      esquema: esquemaRespuesta_()
    });
    calcular_(salida, [], null);
    console.log('OK');
  } catch (err) {
    console.log(err && err.aviso ? err.aviso : 'Error interno: ' + (err && err.name ? err.name : 'desconocido'));
  }
}

function leerPedido_(e) {
  const cuerpo = e && e.postData && e.postData.contents;
  if (typeof cuerpo !== 'string' || !cuerpo) fallo_('solicitud_invalida', 'La solicitud llegó vacía.');
  if (cuerpo.length > MAX_CUERPO) fallo_('imagen_muy_grande', 'La foto es muy grande. Comprímela e intenta de nuevo.');
  let datos;
  try {
    datos = JSON.parse(cuerpo);
  } catch (err) {
    fallo_('solicitud_invalida', 'La solicitud no es un JSON válido.');
  }
  if (!datos || typeof datos !== 'object') fallo_('solicitud_invalida', 'La solicitud no es válida.');

  if (['image/jpeg', 'image/png', 'image/webp'].indexOf(datos.mime) === -1) {
    fallo_('solicitud_invalida', 'Formato de imagen no admitido. Usa JPG, PNG o WebP.');
  }
  const imagen = datos.imagen_base64;
  if (typeof imagen !== 'string' || !imagen) fallo_('solicitud_invalida', 'No llegó ninguna foto.');
  if (imagen.length > MAX_BASE64) fallo_('imagen_muy_grande', 'La foto es muy grande. Comprímela e intenta de nuevo.');
  if (!/^[A-Za-z0-9+\/]+={0,2}$/.test(imagen)) fallo_('solicitud_invalida', 'La foto llegó dañada.');

  const token = datos.token;
  if (typeof token !== 'string' || !/^[A-Za-z0-9._\-]{1,8000}$/.test(token)) {
    fallo_('no_autorizado', 'Inicia sesión de nuevo.');
  }
  return { token: token, imagen: imagen, mime: datos.mime, referencia: leerReferencia_(datos.referencia) };
}

/** Devuelve la referencia saneada o null si no es utilizable. */
function leerReferencia_(ref) {
  if (!ref || typeof ref !== 'object') return null;
  const medida = function (v) {
    const n = numero_(v);
    return n !== null && n > 0 && n <= 1000 ? n : null;
  };
  const nombre = limpiarTexto_(ref.nombre, 60);
  const largo = medida(ref.largo_mm);
  if (!nombre || largo === null) return null;
  return { nombre: nombre, largo_mm: largo, ancho_mm: medida(ref.ancho_mm) };
}

/* ---------- Usuario y límite diario ---------- */

function validarToken_(config, token) {
  let codigo = 0;
  let usuario = null;
  try {
    const r = UrlFetchApp.fetch(config.supabaseUrl + '/auth/v1/user', {
      headers: { apikey: config.clavePublica, Authorization: 'Bearer ' + token },
      muteHttpExceptions: true
    });
    codigo = r.getResponseCode();
    if (codigo === 200) usuario = JSON.parse(r.getContentText());
  } catch (err) {
    usuario = null;
  }
  if (usuario && typeof usuario.id === 'string' && usuario.id) return usuario;
  if (codigo >= 400 && codigo < 500 && codigo !== 429) {
    fallo_('no_autorizado', 'Tu sesión venció. Inicia sesión de nuevo.');
  }
  // Fallo pasajero: no se le pide al usuario cerrar sesión.
  console.error('No se pudo verificar la sesión, estado ' + codigo);
  fallo_('modelo_error', 'No se pudo verificar la sesión. Intenta en un momento.');
}

function validarCorreo_(config, usuario) {
  if (!config.correos.length) return;
  const correo = String(usuario.email || '').toLowerCase();
  if (!correo || config.correos.indexOf(correo) === -1) {
    fallo_('no_autorizado', 'Esta cuenta no tiene permiso para usar la app.');
  }
}

/** Cuenta un análisis. Solo se guardan los contadores del día en curso. */
function contarUso_(config, userId) {
  const candado = LockService.getScriptLock();
  if (!candado.tryLock(10000)) fallo_('modelo_error', 'El servidor está ocupado. Intenta de nuevo.');
  try {
    const props = PropertiesService.getScriptProperties();
    const hoy = Utilities.formatDate(new Date(), 'America/Lima', 'yyyy-MM-dd');
    if (props.getProperty('USO_FECHA') !== hoy) {
      Object.keys(props.getProperties()).forEach(function (k) {
        if (k.indexOf('USO_N_') === 0) props.deleteProperty(k);
      });
      props.setProperty('USO_FECHA', hoy);
    }
    const clave = 'USO_N_' + userId;
    const usados = Number(props.getProperty(clave) || 0);
    if (usados >= config.limite) {
      fallo_('limite_diario', 'Llegaste al límite de ' + config.limite + ' fotos por hoy.');
    }
    props.setProperty(clave, String(usados + 1));
  } finally {
    candado.releaseLock();
  }
}

/* ---------- Tabla de alimentos ---------- */

function cargarCatalogo_(config, token, userId) {
  const cache = CacheService.getScriptCache();
  const base = 'cat3_' + userId;
  const guardado = leerCache_(cache, base);
  if (guardado) return guardado;

  let codigo = 0;
  let filas = null;
  try {
    const r = UrlFetchApp.fetch(config.supabaseUrl + '/rest/v1/alimentos?select=*&order=id', {
      headers: { apikey: config.clavePublica, Authorization: 'Bearer ' + token },
      muteHttpExceptions: true
    });
    codigo = r.getResponseCode();
    if (codigo === 200) filas = JSON.parse(r.getContentText());
  } catch (err) {
    filas = null;
  }
  if (!Array.isArray(filas)) {
    console.error('No se pudo leer la tabla alimentos, estado ' + codigo);
    if (codigo >= 400 && codigo < 500 && codigo !== 429) {
      fallo_('config_faltante', 'No se pudo leer la tabla de alimentos. Revisa Supabase y sus permisos.');
    }
    fallo_('modelo_error', 'No se pudo leer la tabla de alimentos. Intenta en un momento.');
  }
  const catalogo = filas.map(function (f) {
    return {
      id: Number(f.id), tipo: f.tipo, nombre: limpiarTexto_(f.nombre, 80), estado: limpiarTexto_(f.estado, 40),
      porcion_g: f.porcion_g, kcal_100g: f.kcal_100g, kcal_porcion: f.kcal_porcion,
      proteina_g: f.proteina_g, carbohidratos_g: f.carbohidratos_g, grasa_g: f.grasa_g, base: f.base
    };
  });
  if (catalogo.length) guardarCache_(cache, base, catalogo);
  return catalogo;
}

function guardarCache_(cache, base, valor) {
  try {
    const texto = JSON.stringify(valor);
    const trozos = {};
    let n = 0;
    for (let i = 0; i < texto.length; i += CACHE_TROZO) trozos[base + '_' + n++] = texto.slice(i, i + CACHE_TROZO);
    trozos[base] = String(n);
    cache.putAll(trozos, CACHE_SEGUNDOS);
  } catch (err) {
    console.warn('No se pudo guardar la tabla en caché.');
  }
}

function leerCache_(cache, base) {
  try {
    const n = Number(cache.get(base));
    if (!n) return null;
    const claves = [];
    for (let i = 0; i < n; i++) claves.push(base + '_' + i);
    const trozos = cache.getAll(claves);
    let texto = '';
    for (let i = 0; i < n; i++) {
      if (!trozos[claves[i]]) return null;
      texto += trozos[claves[i]];
    }
    return JSON.parse(texto);
  } catch (err) {
    return null;
  }
}

/* ---------- Cálculo ---------- */

function normalizar_(texto) {
  return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function esCarneCruda_(fila) {
  const nombre = normalizar_(fila.nombre);
  return normalizar_(fila.estado).indexOf('crud') === 0 &&
    CARNES_CRUDAS.some(function (c) { return normalizar_(c) === nombre; });
}

/** Valores de la tabla para esos gramos, o null si la fila está incompleta. */
function valoresDeTabla_(fila, gramos, estimado, preparacion) {
  const porPorcion = fila.base === 'porcion' || (!fila.base && fila.tipo === 'plato');
  const divisor = porPorcion ? numero_(fila.porcion_g) : 100;
  const kcal = numero_(porPorcion ? fila.kcal_porcion : fila.kcal_100g);
  if (!divisor || kcal === null) return null;
  let factor = gramos / divisor;
  if ((preparacion === 'cocido' || preparacion === 'frito') && esCarneCruda_(fila)) factor *= FACTOR_COCCION;
  const macro = function (campo) {
    const v = numero_(fila[campo]);
    return v === null ? estimado[campo] : v * factor;
  };
  return {
    kcal: kcal * factor,
    proteina_g: macro('proteina_g'),
    carbohidratos_g: macro('carbohidratos_g'),
    grasa_g: macro('grasa_g')
  };
}

function nivel_(valor) {
  return ['alta', 'media', 'baja'].indexOf(valor) === -1 ? 'baja' : valor;
}

function redondear_(valor, max, decimales) {
  const p = Math.pow(10, decimales);
  return Math.round(Math.min(valor, max) * p) / p;
}

/**
 * Ingredientes limpios. Cada campo se escala (x total / suma) cuando el total viene de la tabla,
 * o cuando la suma lo supera (así, al apagar ingredientes, las cuentas siempre cuadran).
 */
function ingredientes_(lista, total, deTabla) {
  if (!Array.isArray(lista)) return [];
  const limpios = [];
  lista.forEach(function (x) {
    if (limpios.length >= MAX_INGREDIENTES || !x) return;
    const ing = { nombre: limpiarTexto_(x.nombre, 60), gramos: numero_(x.gramos) };
    const completo = ['kcal', 'proteina_g', 'carbohidratos_g', 'grasa_g'].every(function (k) {
      ing[k] = numero_(x[k]);
      return ing[k] !== null;
    });
    if (ing.nombre && ing.gramos && completo) limpios.push(ing);
  });
  ['kcal', 'proteina_g', 'carbohidratos_g', 'grasa_g'].forEach(function (campo) {
    const suma = limpios.reduce(function (s, i) { return s + i[campo]; }, 0);
    const factor = suma > 0 && (deTabla || suma > total[campo]) ? total[campo] / suma : 1;
    const decimales = campo === 'kcal' ? 0 : 1;
    let mayor = null;
    let redondeada = 0;
    limpios.forEach(function (i) {
      i[campo] = redondear_(i[campo] * factor, 5000, decimales);
      redondeada += i[campo];
      if (!mayor || i[campo] > mayor[campo]) mayor = i;
    });
    // El resto del redondeo va al ingrediente mayor, para que sumen el total exacto.
    if (factor !== 1) mayor[campo] = redondear_(Math.max(0, mayor[campo] + total[campo] - redondeada), 5000, decimales);
  });
  limpios.forEach(function (i) { i.gramos = Math.max(1, Math.round(Math.min(i.gramos, 3000))); });
  return limpios;
}

function calcular_(salida, catalogo, referencia) {
  if (!salida || typeof salida !== 'object' || !Array.isArray(salida.alimentos) ||
      typeof salida.referencia_detectada !== 'boolean') {
    fallo_('modelo_error', 'El modelo devolvió una respuesta que no se pudo leer. Intenta de nuevo.');
  }
  const porId = {};
  catalogo.forEach(function (f) { porId[f.id] = f; });

  const alimentos = [];
  let descartados = 0;
  salida.alimentos.forEach(function (a) {
    if (alimentos.length >= MAX_ALIMENTOS) return;
    const gramos = a && numero_(a.gramos);
    const fila = a && Number.isInteger(a.alimento_id) && a.alimento_id > 0 ? porId[a.alimento_id] : null;
    let estimado = null;
    if (a) {
      estimado = {
        kcal: numero_(a.kcal), proteina_g: numero_(a.proteina_g),
        carbohidratos_g: numero_(a.carbohidratos_g), grasa_g: numero_(a.grasa_g)
      };
    }
    const valido = gramos && Object.keys(estimado).every(function (k) { return estimado[k] !== null; });
    const nombre = (fila && fila.nombre) || (a && limpiarTexto_(a.nombre, 80));
    if (!valido || !nombre) {
      descartados++;
      return;
    }
    const g = Math.max(1, Math.round(Math.min(gramos, 3000)));
    const tabla = fila ? valoresDeTabla_(fila, g, estimado, a.preparacion) : null;
    const v = tabla || estimado;
    // Con fila de la tabla el total manda; si no, solo se corrige cuando los ingredientes lo superan.
    const total = {
      kcal: redondear_(v.kcal, 5000, 0),
      proteina_g: redondear_(v.proteina_g, 500, 1),
      carbohidratos_g: redondear_(v.carbohidratos_g, 800, 1),
      grasa_g: redondear_(v.grasa_g, 500, 1)
    };
    alimentos.push({
      nombre: nombre,
      alimento_id: tabla ? fila.id : null,
      gramos: g,
      kcal: total.kcal,
      proteina_g: total.proteina_g,
      carbohidratos_g: total.carbohidratos_g,
      grasa_g: total.grasa_g,
      confianza: nivel_(a.confianza),
      ingredientes: ingredientes_(a.ingredientes, total, !!tabla)
    });
  });
  if (descartados && !alimentos.length) {
    fallo_('modelo_error', 'El modelo devolvió datos inválidos. Intenta de nuevo.');
  }

  const detectada = referencia !== null && salida.referencia_detectada;
  let confianza = nivel_(salida.confianza);
  const avisos = [];
  if (!alimentos.length) {
    confianza = 'baja';
    avisos.push('No se encontró comida en la foto.');
  }
  if (!referencia) {
    confianza = 'baja';
    avisos.push('No se indicó un objeto de referencia: las porciones son aproximadas.');
  } else if (!detectada) {
    confianza = 'baja';
    avisos.push('No se vio el objeto de referencia (' + referencia.nombre + '): las porciones son aproximadas.');
  }
  if (descartados) avisos.push('Se omitió algún alimento con datos inválidos; revisa la lista.');
  if (!catalogo.length) avisos.push('La tabla de alimentos está vacía: se usó solo el estimado del modelo.');
  const delModelo = limpiarTexto_(salida.aviso, 300);
  if (delModelo) avisos.push(delModelo);

  return {
    ok: true, error: null, alimentos: alimentos, referencia_detectada: detectada,
    confianza: confianza, aviso: avisos.join(' ')
  };
}
