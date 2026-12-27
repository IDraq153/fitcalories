# FitCalories

App web instalable (PWA) para iPhone que estima las calorías de una comida a partir de una foto.

Tomas la foto con un objeto de tamaño conocido al lado del plato, el modelo de visión reconoce los alimentos y estima cuántos gramos hay de cada uno, y el servidor calcula calorías, proteínas, carbohidratos y grasas con una tabla de alimentos peruanos.

## Guías de instalación

Síguelas en este orden:

1. [Supabase: base de datos y tu usuario](docs/1-supabase.md)
2. [Gemini y Apps Script: el análisis de fotos](docs/2-gemini-y-apps-script.md)
3. [GitHub Pages e instalación en el iPhone](docs/3-github-pages.md)

## Arquitectura

```mermaid
flowchart LR
    T["iPhone<br/>PWA en GitHub Pages"]
    A["Google Apps Script<br/>(intermediario)"]
    G["API de Gemini"]
    S[("Supabase<br/>usuarios, comidas,<br/>tabla de alimentos")]

    T -- "foto + objeto de referencia + token de sesión" --> A
    A -- "1. valida el token<br/>2. lee la tabla de alimentos" --> S
    A -- "foto + catálogo (clave de API)" --> G
    G -- "alimentos y gramos" --> A
    A -- "calorías y macros" --> T
    T <-- "inicio de sesión y comidas (clave publicable + RLS)" --> S
```

| Pieza | Qué hace |
|---|---|
| PWA (GitHub Pages) | La pantalla que ves en el iPhone |
| Apps Script | Guarda la clave de la API, valida quién eres, llama al modelo y calcula |
| Gemini (`gemini-3.5-flash-lite`, capa gratuita; respaldo automático a `gemini-3.6-flash`) | Reconoce los alimentos y estima los gramos |
| Supabase | Inicio de sesión, historial de comidas, objetos de referencia y tabla de alimentos |

Sin conexión, la app guarda la foto o el cambio en el teléfono y lo envía cuando vuelve la conexión, con la app abierta (iOS no envía en segundo plano). Las fotos se analizan entonces y debes revisarlas antes de que cuenten. El historial sin conexión muestra solo lo que ya habías visto en ese teléfono.

El script también admite Claude (`PROVEEDOR=claude`), que es de pago. La opción elegida para este proyecto es Gemini.

## Por qué la clave de la API no está en el frontend

El repositorio es público y, además, todo el código que corre en el navegador lo puede leer cualquiera. Una clave puesta ahí sería de todos: la podrían usar a tu nombre y agotar tu cuota (o cobrarte, si activas la facturación).

Por eso la clave vive en las **Propiedades del script** de Apps Script, que no se publican. La URL del script sí es pública, así que antes de gastar una llamada al modelo se revisa:

1. **Token de sesión**: el script le pregunta a Supabase si el token es de un usuario real.
2. **`CORREOS_PERMITIDOS`**: si la configuras, solo esas cuentas pueden usarlo.
3. **Límite diario**: 50 fotos por usuario y por día (hora de Lima), cambiable con `LIMITE_DIARIO`. Cuenta cada intento de análisis, aunque el modelo falle.

## Por qué la clave publicable de Supabase sí puede ser pública

La clave publicable (`sb_publishable_...`) solo identifica tu proyecto. Lo que se puede leer o escribir lo deciden las reglas **RLS** (Row Level Security) de la base de datos, que `01_esquema.sql` activa en todas las tablas:

- Cada usuario ve y cambia solo sus comidas y sus objetos de referencia.
- La tabla de alimentos es de solo lectura para cualquiera.

La clave **secreta** (`sb_secret_...` o `service_role`) se salta RLS: no la pongas en ningún lado. El script rechaza una clave que empiece con `sb_secret_`.

## Cómo se calculan las calorías

1. **El modelo** mira la foto y devuelve hasta 8 alimentos: nombre, fila de la tabla que coincide, gramos, preparación y su propio estimado.
2. **Objeto de referencia**: el modelo recibe las medidas reales del objeto (tenedor, cuchara, tarjeta, moneda) y lo usa como escala. Mide el tuyo y corrige las medidas.
3. **Tabla** (195 alimentos y 68 platos y bebidas): si hay coincidencia, el servidor calcula con los valores de la tabla y no con los del modelo.
   - Alimentos: valor por 100 g × gramos ÷ 100.
   - Platos: valor por porción × gramos ÷ gramos de la porción.
4. **Carne o pescado crudo en la tabla** que en la foto se ve cocido o frito: se multiplica por **1.3**, porque al cocinarse pierde agua y cada gramo concentra más.
5. **Sin coincidencia** (o fila incompleta): se usa el estimado del modelo. Lo mismo para un macro que falte en la tabla.
6. **Confianza** (alta, media o baja): la propone el modelo, pero el servidor la baja a **baja** si no indicaste objeto, si el objeto no se ve en la foto o si no se encontró comida.

La pestaña **Plan** (metas, entreno y sugerencias) está explicada en [docs/plan.md](docs/plan.md).

## Privacidad

- En la **capa gratuita de Gemini**, Google puede usar lo que envías (tus fotos) para mejorar sus productos, y revisores humanos pueden leerlo. Google pide no enviar información sensible o personal ([términos](https://ai.google.dev/gemini-api/terms)).
- Evita que salgan caras, documentos o papeles en la foto. Si usas la opción «tarjeta», **no pongas tu DNI ni una tarjeta bancaria**: usa otra tarjeta del mismo tamaño que no tenga datos tuyos.
- Los términos de Gemini exigen ser mayor de 18 años.
- En Supabase se guarda una miniatura de la foto junto con la comida.
- Las fotos pendientes se quedan en el teléfono hasta que las guardes o las descartes (cerrar sesión no las borra).

## Límites de precisión

Son **estimaciones**, no mediciones. Una foto no muestra el aceite, el azúcar ni lo que hay debajo. Los platos preparados pueden variar entre 20 y 30 % según la receta y la porción. Revisa la lista y corrige antes de guardar. No la uses para decisiones médicas.

## Carpetas

| Carpeta | Contenido |
|---|---|
| raíz y `src/` | Frontend (Vite + React + TypeScript), publicado con GitHub Actions. Configuración pública en `src/config.ts` |
| `apps-script/` | `Code.gs`, `Modelos.gs`, `appsscript.json` y pruebas |
| `supabase/` | `01_esquema.sql`, `02_alimentos.sql`, `03_bebidas.sql`, `04_plan.sql`, `05_mas_alimentos.sql`, su generador y pruebas |
| `public/`, `scripts/`, `data/` | Íconos, scripts de generación y `alimentos.csv` |
| `.github/workflows/` | Publicación en GitHub Pages |
| `docs/` | Guías paso a paso |

En `src/config.ts` van `SUPABASE_URL`, `SUPABASE_ANON_KEY` (ahí va la clave publicable) y `APPS_SCRIPT_URL`. Si están vacías, la app corre en modo de prueba (demo).

## Pruebas

Necesitas [Node.js](https://nodejs.org). No llaman a ninguna API real.

```bash
# Frontend (desde la raíz del proyecto)
npm install
npm test

# Apps Script (sin dependencias)
node apps-script/tests/run.js

# Base de datos (PostgreSQL en memoria)
cd supabase/tests
npm install
npm test
```
