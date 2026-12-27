# 2. Gemini y Apps Script: el análisis de fotos

Antes haz el [paso 1](1-supabase.md). Necesitas la URL del proyecto y la clave publicable de Supabase.

Hazlo desde una computadora. Los botones pueden salir en español o en inglés según tu cuenta de Google.

## 1. Crea tu clave gratuita de Gemini

1. Entra a [Google AI Studio, página de claves](https://aistudio.google.com/apikey) con tu cuenta de Google.
2. Acepta los términos si te los pide (debes ser mayor de 18 años).
3. Pulsa **Create API key**. Si te pide un proyecto, usa el que ofrece o crea uno.
4. Copia la clave. La pegarás solo en las Propiedades del script (sección 4).

**No actives la facturación** (billing). Así te quedas en la capa gratuita: si se acaba la cuota, las fotos fallan, pero no te cobran. A cambio, Google puede usar tus fotos para mejorar sus productos (mira [Privacidad](../README.md#privacidad)).

Tus límites de uso se ven en [AI Studio → Rate limit](https://aistudio.google.com/rate-limit).

> No pegues la clave en el código, en GitHub ni en un chat. Si se te escapa, bórrala en AI Studio y crea otra.

## 2. Crea el proyecto de Apps Script

1. Entra a [script.google.com](https://script.google.com) y pulsa **Nuevo proyecto** (New project).
2. Cambia el nombre a `fitcalories`.
3. Abre **Configuración del proyecto** (Project Settings, el ícono de engranaje) y marca **Mostrar el archivo de manifiesto "appsscript.json" en el editor**.
4. Vuelve al **Editor** (ícono `< >`). Ahora ves el archivo `appsscript.json`.

## 3. Pega el código

1. En `Código.gs` (o `Code.gs`), borra todo y pega el contenido de `apps-script/Code.gs`.
2. Pulsa **+** junto a Archivos, elige **Secuencia de comandos** (Script), ponle de nombre `Modelos` (sin `.gs`) y pega `apps-script/Modelos.gs`.
3. En `appsscript.json`, borra todo y pega `apps-script/appsscript.json`.
4. Guarda (ícono de disquete o Ctrl+S / Cmd+S).

## 4. Configura las Propiedades del script

En **Configuración del proyecto**, baja a **Propiedades del script** (Script Properties), pulsa **Agregar propiedad del script** (Add script property) y agrega una por una. Los nombres van en mayúsculas, tal cual. Al final pulsa **Guardar propiedades del script**.

| Propiedad | ¿Obligatoria? | Valor |
|---|---|---|
| `PROVEEDOR` | Sí | `gemini` (la otra opción es `claude`, de pago) |
| `CLAVE_API` | Sí | La clave de Gemini de la sección 1 |
| `SUPABASE_URL` | Sí | La Project URL, con `https://` |
| `SUPABASE_CLAVE_PUBLICA` | Sí | La clave publicable `sb_publishable_...` |
| `CORREOS_PERMITIDOS` | No, pero recomendada | Tu correo de la app. Si son varios, sepáralos con comas |
| `MODELO` | No | `gemini-3.5-flash-lite` (es el valor si no la creas) |
| `MODELO_RESPALDO` | No | Solo Gemini. `gemini-3.6-flash` (es el valor si no la creas). Admite varios separados por comas |
| `LIMITE_DIARIO` | No | Fotos por usuario y día. Sin ella son 50 |

El script crea solo las propiedades que empiezan con `USO_`. Son el contador del día; no las toques.

Si el modelo principal está saturado o falla (estados 429, 500, 502, 503 o 504), el script pasa sin pausa al de respaldo, sin repetir ninguno. Recuerda 30 minutos el modelo que respondió y, si uno devolvió 429 o 503, lo salta 10 minutos (si todos están marcados, los prueba igual). Pasados unos 25 segundos ya no empieza otro intento. Cuando responde un respaldo, la app muestra el aviso «Se usó un modelo de respaldo; revisa las porciones.» Cada intento queda en **Ejecuciones** con el modelo y el estado.

Si usaras Claude, `CLAVE_API` sería una clave de Anthropic y, sin `MODELO`, el script usa `claude-opus-5-6`.

## 5. Autoriza y revisa

1. En el editor abre `Code.gs`.
2. En la barra de arriba elige la función **revisarConfiguracion** y pulsa **Ejecutar** (Run).
3. Google pide autorización: pulsa **Revisar permisos** y elige tu cuenta.
4. Probablemente salga **Google no verificó esta app** (Google hasn't verified this app). Es normal: la app es tuya y no la mandaste a revisión. Pulsa **Configuración avanzada** (Advanced) y luego **Ir a fitcalories (no seguro)** (Go to ... (unsafe)).
5. Acepta. El único permiso que pide el script es conectarse a servicios externos (Supabase y el modelo).

Haz esto solo con tu propio script, cuyo código pegaste tú.

En el registro de ejecución debe salir:

```
Configuración completa. Supabase respondió con estado 200.
```

- Si dice `Falta configurar en el servidor: ...`, corrige esas propiedades.
- Si el estado no es 200, revisa la URL y la clave publicable, y que el proyecto no esté pausado.

Esta revisión **no** prueba la clave de Gemini. Para eso, elige la función **probarProveedor** y pulsa **Ejecutar**: en el registro deben salir el modelo que respondió y `OK`.

## 6. Publica como aplicación web

1. Arriba a la derecha: **Implementar** (Deploy) → **Nueva implementación** (New deployment).
2. Junto a **Seleccionar tipo**, pulsa el engranaje y elige **Aplicación web** (Web app).
3. Completa:
   - **Ejecutar como** (Execute as): **Yo** (Me).
   - **Quién tiene acceso** (Who has access): **Cualquier usuario** (Anyone). No elijas la opción que exige tener cuenta de Google.
4. Pulsa **Implementar**.
5. Copia la **URL de la aplicación web**, la que termina en `/exec`.

"Cualquier usuario" suena arriesgado, pero el script exige una sesión válida de tu Supabase antes de analizar nada. La app no puede iniciar sesión en Google, por eso se necesita así.

## 7. Comprueba la URL

Abre la URL `/exec` en el navegador. Debe mostrar:

```json
{"ok":true,"servicio":"larper-calories"}
```

Si te pide iniciar sesión en Google, revisa **Quién tiene acceso**. Usa la URL `/exec`, no la de prueba `/dev`.

Guarda esa URL: va en el [paso 3](3-github-pages.md).

## Cómo actualizar el código sin cambiar la URL

1. Pega el código nuevo y guarda.
2. **Implementar → Gestionar implementaciones** (Manage deployments).
3. Elige la implementación activa y pulsa **Editar** (lápiz).
4. En **Versión** elige **Nueva versión** (New version).
5. Pulsa **Implementar**.

No uses "Nueva implementación" para actualizar: te daría otra URL.

Cambiar una Propiedad del script no necesita una versión nueva. Si cambias la tabla de alimentos en Supabase, el script puede tardar hasta 6 horas en verla, porque la guarda en caché.

## Si algo falla

El script responde con un código de error y un aviso.

| Código | Qué pasó | Qué hacer |
|---|---|---|
| `config_faltante` | Falta una propiedad o está mal; la clave de API fue rechazada; el modelo no existe; o no se pudo leer la tabla de alimentos | Lee el aviso. Corre `revisarConfiguracion`. Revisa `CLAVE_API` y `MODELO`, y que hayas ejecutado los dos SQL |
| `no_autorizado` | Sesión vencida, o tu correo no está en `CORREOS_PERMITIDOS` | Cierra sesión y vuelve a entrar. Revisa que el correo esté bien escrito |
| `solicitud_invalida` | La app mandó algo vacío o dañado, o un formato que no es JPG, PNG o WebP | Toma la foto de nuevo |
| `imagen_muy_grande` | La foto pesa demasiado | Toma otra o usa una más liviana |
| `limite_diario` | Llegaste al máximo de fotos del día | Espera a mañana (hora de Lima) o sube `LIMITE_DIARIO` |
| `modelo_error` | El modelo está saturado, sin cuota o no respondió bien; el servidor está ocupado; o no se pudo verificar tu sesión | Intenta en un rato. Si siempre falla, abre **Ejecuciones** (Executions) en Apps Script y busca el estado que devolvió el proveedor; revisa tu cuota en AI Studio |
| Aviso "El servicio de análisis falló (código N)" o cualquier duda sobre Gemini | El proveedor rechazó la solicitud; el aviso solo trae el código HTTP | En el editor abre `Code.gs`, elige **probarProveedor** y pulsa **Ejecutar**. Gasta una solicitud de la cuota, sin usar tus fotos ni el contador del día. Sale el modelo que respondió y `OK`, o una línea por intento con `estado`, `status`, `reason` y `message`. Si cambiaste el código, además [publica una **Nueva versión**](#cómo-actualizar-el-código-sin-cambiar-la-url): la app sigue usando la versión anterior hasta que lo hagas |

Si la tabla de alimentos está vacía no sale error: la app avisa que usó solo el estimado del modelo. Ejecuta `02_alimentos.sql`.

## Páginas oficiales

- [Claves de la API de Gemini](https://ai.google.dev/gemini-api/docs/api-key)
- [Precios y capa gratuita](https://ai.google.dev/gemini-api/docs/pricing)
- [Niveles de razonamiento de Gemini](https://ai.google.dev/gemini-api/docs/generate-content/thinking)
- [Aplicaciones web de Apps Script](https://developers.google.com/apps-script/guides/web)
- [Implementaciones](https://developers.google.com/apps-script/concepts/deployments)
- [Propiedades del script](https://developers.google.com/apps-script/guides/properties)
