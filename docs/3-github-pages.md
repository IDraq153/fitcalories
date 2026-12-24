# 3. GitHub Pages e instalación en el iPhone

Antes haz los pasos [1](1-supabase.md) y [2](2-gemini-y-apps-script.md).

## 1. Crea el repositorio (si todavía no existe)

1. Entra a [github.com](https://github.com) con tu cuenta `IDraq153`.
2. Crea un repositorio nuevo llamado `larper-calories` y déjalo **Public**.
3. Sube la carpeta completa del proyecto, incluida la carpeta oculta `.github`. Lo más fácil es con [GitHub Desktop](https://desktop.github.com). No subas `node_modules` ni `dist`, pero sí `package-lock.json`.

Antes de subir, revisa que no haya ninguna clave de Gemini ni clave secreta de Supabase en los archivos.

## 2. Activa Pages con GitHub Actions

1. En el repositorio abre **Settings**.
2. En el menú lateral entra a **Pages**.
3. En **Build and deployment → Source**, elige **GitHub Actions**.

Si GitHub te sugiere plantillas, ignóralas: el proyecto trae su propio flujo de publicación.

## 3. Llena `src/config.ts`

Abre `src/config.ts` (puedes editarlo en GitHub con el ícono del lápiz) y escribe cada valor entre las comillas:

| Nombre | Valor |
|---|---|
| `SUPABASE_URL` | La Project URL de Supabase |
| `SUPABASE_ANON_KEY` | La clave **publicable** `sb_publishable_...` (aunque el nombre diga "anon") |
| `APPS_SCRIPT_URL` | La URL de Apps Script que termina en `/exec` |

Estos tres datos pueden ser públicos. La clave de Gemini **no** va aquí. Si los dejas vacíos, la app queda en modo de prueba.

Guarda con **Commit changes** en la rama principal (`main`).

Antes de publicar, el flujo corre las pruebas y se detiene si encuentra una clave secreta en `config.ts`. Aun así, lo que subes a un repositorio público ya queda a la vista: si pasa, revoca esa clave en Supabase y crea otra.

## 4. Revisa que se haya publicado

1. Abre la pestaña **Actions** del repositorio.
2. Entra a la ejecución más reciente de **Publicar en GitHub Pages**. Espera el check verde. El flujo corre solo con cada cambio en `main`; también puedes lanzarlo con **Run workflow**.
3. Si sale una X roja, ábrela y lee el paso que falló. Si falló porque Pages no estaba activado, haz la sección 2 y vuelve a ejecutarla (**Re-run jobs**).

Tu app queda en:

**https://idraq153.github.io/larper-calories/**

La primera vez puede tardar unos minutos en aparecer.

## 5. Instálala en el iPhone

1. Abre la dirección en **Safari**.
2. Toca **Compartir** (según tu versión de iOS, puede estar dentro del botón de tres puntos `···`).
3. Baja y toca **Agregar a inicio** (Add to Home Screen).
4. Si aparece **Abrir como app web** (Open as Web App), déjalo activado.
5. Toca **Agregar**.

## 6. Primer inicio

1. Abre la app desde el ícono nuevo, no desde Safari.
2. Escribe el correo y la contraseña que creaste en [Supabase](1-supabase.md#4-crea-tu-usuario) y toca **Entrar**. Puede que tengas que iniciar sesión aunque ya lo hayas hecho en Safari.
3. En la pestaña **Objetos**, mide tu tenedor y tu cuchara con una regla y corrige las medidas (en milímetros). Se guardan solas: espera a ver **Guardado**. Para esto necesitas conexión.
4. En la pestaña **Registrar**, elige el objeto que pondrás junto al plato, toca **Continuar** y toma tu primera foto: plato completo, desde arriba o a unos 45 grados, con buena luz y el objeto al mismo nivel que el plato.

Si arriba dice **Modo de prueba**, falta alguno de los tres valores de `src/config.ts` (o aún ves la versión anterior: espera a que termine la publicación, y cierra y vuelve a abrir la app).

## Si no usas la app varios días

Supabase (plan gratuito) puede pausar el proyecto tras 7 días de muy poca actividad. Si no puedes iniciar sesión o guardar, entra al panel de Supabase y pulsa **Resume project**. Más detalles en [la guía 1](1-supabase.md#si-el-proyecto-se-pausa).

## Páginas oficiales

- [Fuente de publicación de GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
- [Convertir un sitio en app en Safari (Apple)](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/26/ios/26)
- [Pausa de proyectos en Supabase](https://supabase.com/docs/guides/platform/free-project-pausing)
