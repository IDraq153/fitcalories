# 1. Supabase: base de datos y tu usuario

Al terminar tendrás las tablas creadas, tu usuario y dos datos para copiar: la **URL del proyecto** y la **clave publicable**.

Los nombres de botones de Supabase están en inglés y a veces cambian. Si no ves uno igual, busca el más parecido.

## 1. Crea el proyecto

1. Entra a [supabase.com](https://supabase.com), crea una cuenta y abre el panel (Dashboard).
2. Crea un proyecto nuevo (**New project**).
3. Ponle un nombre, por ejemplo `fitcalories`.
4. Crea una **contraseña de la base de datos** y guárdala en un lugar seguro. La app no la usa.
5. Elige la región más cercana a Perú (normalmente la de São Paulo) y el plan gratuito.
6. Espera a que termine de crearse.

## 2. Crea las tablas

1. En el menú lateral abre **SQL Editor** y crea una consulta nueva.
2. Abre el archivo `supabase/01_esquema.sql`, copia **todo**, pégalo y pulsa **Run**.
3. Crea otra consulta nueva, pega **todo** `supabase/02_alimentos.sql` y pulsa **Run**.
4. Haz lo mismo con `supabase/03_bebidas.sql` (bebidas peruanas).
5. Y con `supabase/05_mas_alimentos.sql` (más alimentos, bebidas, cremas y salsas).
5. Y con `supabase/04_plan.sql` (pestaña Plan: tus datos y entrenos).

El orden importa: primero el `01`, después el `02` y después el `03` y al final el `04`.

Se pueden volver a ejecutar sin perder tus comidas. Ojo: el `02` devuelve las filas 1 a 151 a los valores del archivo, así que pisa los cambios que hayas hecho en esos alimentos. El `03` hace lo mismo con las filas 152 a 183.

## 3. Verifica

En una consulta nueva ejecuta:

```sql
select count(*) from public.alimentos;
```

Debe salir **263** (195 alimentos y 68 platos y bebidas).

## 4. Crea tu usuario

1. Ve a **Authentication → Users**.
2. Pulsa **Add user** y elige la opción para **crear un usuario** con correo y contraseña (no la de invitación). Suele llamarse **Create new user**.
3. Escribe tu correo y una contraseña fuerte. Si aparece la casilla **Auto Confirm User**, márcala.
4. Guarda la contraseña: la usarás para entrar a la app.

Al crear el usuario, la base de datos le agrega sola los cuatro objetos de referencia (tenedor, cuchara, tarjeta y moneda de 1 sol).

## 5. Cierra los registros nuevos

Hazlo **después** de crear tu usuario, para que nadie más se registre en tu proyecto.

1. En **Authentication**, busca la configuración de inicio de sesión (**Sign In / Providers**).
2. Desactiva **Allow new users to sign up**.
3. Guarda los cambios.

La app sigue mostrando el botón **Crear cuenta nueva**; con los registros cerrados responde "El registro de cuentas nuevas está cerrado en este proyecto."

## 6. Copia la URL y la clave publicable

1. Pulsa **Connect** (arriba en tu proyecto): ahí aparecen la URL y la clave publicable. Las claves también están en **Settings → API Keys**.
2. Copia:
   - **Project URL**: algo como `https://abcdefgh.supabase.co`
   - **Publishable key**: empieza con `sb_publishable_`

Estos dos datos van en el [paso 2](2-gemini-y-apps-script.md) y en el [paso 3](3-github-pages.md).

> **Nunca copies la clave secreta** (`sb_secret_...`) **ni la `service_role`**. Se saltan las reglas de seguridad. No van en la app, ni en Apps Script, ni en GitHub, ni en un chat.

## Si el proyecto se pausa

En el plan gratuito, Supabase puede pausar un proyecto con muy poca actividad durante 7 días. Te avisa por correo antes. Usar la app algunas veces al día suele bastar para evitarlo. Si se pausa, abre el proyecto en el panel y pulsa **Resume project**; no lo dejes pausado por meses.

## Páginas oficiales

- [Claves de API](https://supabase.com/docs/guides/getting-started/api-keys)
- [Usuarios](https://supabase.com/docs/guides/auth/users)
- [Configuración de Auth](https://supabase.com/docs/guides/auth/general-configuration)
- [Pausa de proyectos](https://supabase.com/docs/guides/platform/free-project-pausing)

## Ronda 2 y "Mis versiones"

En el SQL Editor, en este orden y antes de publicar la app:

1. `supabase/06_ronda2.sql` (70 filas nuevas; la comprobación final debe decir 70).
2. `supabase/07_ingredientes.sql` (columna de ingredientes, tabla `mis_versiones` con RLS y `guardar_comida` actualizada).
