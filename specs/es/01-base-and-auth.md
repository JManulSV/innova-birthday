[English](../01-base-and-auth.md) · **Español**

# SPEC 01 — Base del proyecto y autenticación

> Traducción de `specs/01-base-and-auth.md`. Si difieren, manda la versión en inglés.

> **Status:** Implemented
> **Depende de:** —
> **Fecha:** 2026-12-09 (actualizada 2026-12-10; implementada 2026-12-10)
> **Objetivo:** Montar el proyecto Next.js + Supabase, desplegado en Vercel, donde los usuarios internos inician sesión con correo y contraseña y todas las rutas salvo `/login` están protegidas.

**Cambios 2026-12-10 (durante la implementación, sigue `Approved`):** cuatro puntos actualizados para coincidir con lo construido. Cada uno se explica en [Decisiones](#decisiones):

1. El archivo de configuración de Supabase es `supabase/config.jsonc`, no `config.toml`.
2. `npm run typecheck` ejecuta `next typegen && tsc --noEmit`.
3. `signIn` devuelve su propio `LoginState` en lugar de `ActionResult`.
4. El criterio de TSDoc excluye los archivos de shadcn/ui de terceros en `src/components/ui/`.

## Por qué existe esta spec

Es la Etapa 0 del [roadmap](../../docs/es/roadmap.md) y el hito **M1: Acceso interno**. Todas las specs posteriores se apoyan en la estructura, los comandos, el manejo del entorno y la verificación de sesión que se definen aquí. [CLAUDE.md](../../CLAUDE.md) dice que los comandos del proyecto se definen en esta spec. [architecture.md §3](../../docs/es/architecture.md#3-estructura-de-carpetas-propuesta) dice que la estructura de carpetas se confirma aquí.

## Alcance

**Incluye:**

- Un proyecto Next.js (última versión estable, App Router, TypeScript estricto, carpeta `src/`, alias `@/`) con npm.
- Herramientas: ESLint (configuración de Next.js), Prettier, Vitest y los scripts de npm de [Comandos](#comandos).
- Variables de entorno validadas con Zod en `src/lib/env.ts`, y `.env.example`.
- Supabase local con la CLI de Supabase (devDependency) y Docker. El registro público está desactivado y `supabase/seed.sql` contiene un usuario de prueba ficticio.
- Un cliente de Supabase del lado del servidor y una verificación de sesión `requireUser()`.
- Un interceptor de peticiones (middleware/proxy de Next.js) que refresca la sesión de Supabase. Redirige las peticiones sin sesión a `/login` y las peticiones con sesión a `/login` hacia `/`.
- Una página `/login` con correo y contraseña, hecha con shadcn/ui (`button`, `input`, `label`, `card`).
- El layout protegido `(app)`, con menú lateral (aún sin enlaces), el correo del usuario con sesión y un botón "Cerrar sesión".
- Una página de inicio protegida `/` que es provisional hasta la Etapa 1.
- Un workflow de CI en GitHub Actions que ejecuta revisión de formato, lint, typecheck, pruebas y build en cada pull request y en cada push a `main`.
- Despliegue en Vercel (plan Hobby):
  - Los despliegues de preview usan el proyecto de Supabase de **prueba**.
  - Producción usa el proyecto de Supabase de **producción**.
  - El registro está desactivado en ambos proyectos.
- Actualizaciones a los documentos globales (y sus copias en `docs/es/`) que esta spec confirma o cambia.

**Fuera de alcance (para specs futuras):**

- Recuperar contraseña ("olvidé mi contraseña") y cambiar contraseña. Un administrador restablece contraseñas desde el panel de Supabase.
- Crear usuarios desde la app. Los usuarios los crea un administrador en el panel de Supabase.
- Roles y permisos (fuera del MVP).
- Cualquier tabla de la aplicación, migración o política RLS (Etapa 1 en adelante).
- Tipos generados de Supabase (`supabase gen types`), que se agregan con la primera tabla.
- La service role key y su cliente (los agrega la primera spec que los necesite, Etapa 3/4/6).
- Utilidades de fechas de México (`src/lib/domain/`), que agrega la primera spec que las necesite.
- `CRON_SECRET`, Resend y el cron de `vercel.json` (Etapas 3, 4 y 6).
- Regresar a la ruta solicitada después del login (`?next=`).
- Otros componentes de shadcn/ui (table, dialog, sonner, sheet…), que se agregan cuando una pantalla los usa.
- Elegir entre los planes Hobby y Pro de Vercel (se revisa antes de la Etapa 6).

## Modelo de datos

Esta spec **no agrega tablas de la aplicación ni migraciones**. Los usuarios viven en Supabase Auth (`auth.users`).

Variables de entorno (`src/lib/env.ts`, validadas con Zod al arrancar):

```ts
// Públicas, seguras en el bundle del navegador
NEXT_PUBLIC_SUPABASE_URL      // url
NEXT_PUBLIC_SUPABASE_ANON_KEY // texto no vacío
```

Entrada del formulario de login (`src/app/(auth)/login/schema.ts`):

```ts
const loginSchema = z.object({
  email: z.string().trim().email(),   // mensaje: "Escribe un correo válido."
  password: z.string().min(1),        // mensaje: "Escribe tu contraseña."
});
type LoginInput = z.infer<typeof loginSchema>;
```

Forma del resultado de una Server Action (`src/lib/action-result.ts`, de [coding-guidelines.md §3](../../docs/es/coding-guidelines.md#3-nextjs-app-router)):

```ts
type ActionResult<T = void> = { ok: true; data: T } | { ok: false; error: string };
```

Estado del formulario de login (`src/app/(auth)/login/actions.ts`), que `signIn` devuelve en lugar de `ActionResult` porque el formulario necesita un error por campo:

```ts
type LoginState = {
  email: string;                                          // correo escrito, se conserva tras un error
  fieldErrors?: Partial<Record<keyof LoginInput, string>>; // mensaje de Zod por campo
  error?: string;                                          // p. ej. "Correo o contraseña incorrectos."
};
```

Usuario de prueba local (en `supabase/seed.sql`, datos ficticios): `admin@example.com` / `password123`.

### Comandos

| Script | Ejecuta |
|---|---|
| `npm run dev` | Servidor de desarrollo de Next.js |
| `npm run build` | Build de producción |
| `npm run start` | Sirve el build de producción |
| `npm run lint` | ESLint |
| `npm run typecheck` | `next typegen && tsc --noEmit` |
| `npm run format` | Prettier, escribe |
| `npm run format:check` | Prettier, solo revisa |
| `npm test` | Vitest, una sola ejecución |
| `npm run test:watch` | Vitest, modo watch |
| `npm run db:start` | `supabase start` (Supabase local en Docker) |
| `npm run db:stop` | `supabase stop` |
| `npm run db:reset` | `supabase db reset` (vuelve a aplicar migraciones y seed) |

### Estructura resultante

```
.github/workflows/ci.yml
src/
  app/
    (auth)/login/          page.tsx, login-form.tsx, actions.ts, schema.ts, schema.test.ts
    (app)/                 layout.tsx, page.tsx, actions.ts (cerrar sesión)
    layout.tsx, globals.css, error.tsx, not-found.tsx
  components/ui/           shadcn/ui: button, input, label, card
  lib/
    db/supabase-server.ts  cliente de Supabase del servidor (cookies)
    db/supabase-middleware.ts  refresco de sesión para el interceptor
    auth.ts                getUser() / requireUser()
    action-result.ts       tipo ActionResult
    env.ts                 entorno validado con Zod
    utils.ts               helper cn() de shadcn
  middleware.ts            (o proxy.ts, el nombre que use la versión instalada de Next.js)
supabase/
  config.jsonc             enable_signup = false
  migrations/              vacía (.gitkeep)
  seed.sql                 usuario de prueba ficticio
.env.example
```

## Plan de implementación

1. **Crear el proyecto Next.js.** Ejecutar `create-next-app@latest` con TypeScript, App Router, `src/`, Tailwind CSS, ESLint y el alias `@/`, usando npm. Quitar el contenido de ejemplo y poner `<html lang="es-MX">` y el título de página "InnovaBirthday". Verificación: `npm run dev` muestra una página en blanco y `npm run build` pasa.
2. **Scripts de formato y revisión de tipos.** Agregar Prettier con `.prettierrc` y `.prettierignore`, más los scripts `format`, `format:check` y `typecheck`. Formatear todo el árbol una vez. Verificación: `npm run format:check`, `npm run lint` y `npm run typecheck` pasan.
3. **Vitest.** Agregar Vitest con `vitest.config.ts` (entorno node, alias `@/`, `src/**/*.test.ts`), más los scripts `test` y `test:watch`. Agregar `src/app/(auth)/login/schema.ts` con `loginSchema` y `schema.test.ts`. Las pruebas cubren una entrada válida, un correo inválido, una contraseña vacía y el recorte de espacios del correo. Verificación: `npm test` pasa.
4. **Entorno.** Agregar `zod` y `server-only`. Crear `src/lib/env.ts`, que valida las variables de [Modelo de datos](#modelo-de-datos) y es el único que lee `process.env`. Crear `.env.example` y asegurar que `.gitignore` ignore `.env*.local`. Verificación: `npm run build` falla con un mensaje claro cuando falta una variable.
5. **Supabase local.** Agregar la CLI `supabase` como devDependency. Ejecutar `supabase init` y poner `enable_signup = false` en `supabase/config.jsonc`. Agregar `supabase/migrations/.gitkeep` y un `seed.sql` que crea el usuario ficticio `admin@example.com` / `password123` en `auth.users` y `auth.identities`. Agregar los scripts `db:start`, `db:stop` y `db:reset`. Verificación: después de `npm run db:start`, Supabase Studio muestra el usuario y una llamada de registro por la API es rechazada.
6. **Cliente de Supabase del servidor y verificación de sesión.** Agregar `@supabase/ssr` y `@supabase/supabase-js`. Crear `src/lib/db/supabase-server.ts` (el cliente del servidor basado en cookies, `server-only`) y `src/lib/auth.ts`. En `auth.ts`, `getUser()` devuelve el usuario o `null`, y `requireUser()` redirige a `/login` cuando no hay usuario. Crear `src/lib/action-result.ts`. Verificación: typecheck y build pasan.
7. **Interceptor de peticiones.** Crear `src/lib/db/supabase-middleware.ts` (refresca las cookies de sesión y devuelve el usuario) y el archivo interceptor en la raíz. Hace tres cosas:
   - Redirige toda petición sin sesión a `/login`.
   - Redirige una petición con sesión a `/login` hacia `/`.
   - Omite los recursos estáticos.

   Verificación: sin sesión, abrir `/` termina en `/login`.
8. **shadcn/ui.** Ejecutar `shadcn init` y agregar `button`, `input`, `label` y `card`. Verificación: el build pasa.
9. **Página de login.** Crear `src/app/(auth)/login/page.tsx`, `login-form.tsx` (un componente cliente pequeño) y `actions.ts` (la Server Action `signIn`, que valida en el servidor y devuelve un `LoginState`).
   - La página muestra una tarjeta titulada "Iniciar sesión", con los campos "Correo electrónico" y "Contraseña" y el botón "Entrar".
   - Los errores de Zod se muestran junto a cada campo. Las credenciales incorrectas muestran "Correo o contraseña incorrectos.".
   - Mientras se envía, el botón está desactivado con un spinner, y el correo escrito se conserva cuando regresa un error.
   - Si todo sale bien, el usuario es redirigido a `/`.

   Verificación: iniciar sesión con el usuario del seed llega a `/`, y las credenciales incorrectas muestran el mensaje.
10. **Layout protegido e inicio.** Crear `src/app/(app)/layout.tsx`. Llama a `requireUser()` y muestra dos cosas:
    - un menú lateral con el nombre "InnovaBirthday", que en móvil se vuelve una barra superior plegable;
    - el correo del usuario y un botón "Cerrar sesión".

    Crear `src/app/(app)/actions.ts` con la acción `signOut`, que cierra la sesión y redirige a `/login`. Crear `src/app/(app)/page.tsx` con el texto provisional "Bienvenido a InnovaBirthday. Las secciones aparecerán aquí conforme se construyan.". Agregar `src/app/error.tsx` (un mensaje amable en español, con el detalle registrado en el log) y `src/app/not-found.tsx`. Verificación: iniciar sesión, ver el correo y cerrar sesión funciona de punta a punta.
11. **CI.** Crear `.github/workflows/ci.yml`. Se ejecuta en pull requests y en pushes a `main`, con Node 24: `npm ci`, `format:check`, `lint`, `typecheck`, `test` y `build`. El build usa variables públicas de Supabase de relleno. Verificación: el workflow pasa en el pull request de la rama.
12. **Documentación.** Actualizar cada documento de abajo y su copia en español en `docs/es/`, subiendo la versión y agregando una línea de "Cambios":
    - `docs/architecture.md`: §3 confirmada. Agregar los archivos `auth.ts`, `action-result.ts` y el interceptor, y decir que `lib/domain`, `lib/email` y `lib/images` los crean sus etapas. Anotar que el cliente con service role llega con su primer uso.
    - `docs/ui-ux.md` §2: el inicio antes de la Etapa 1 es la página provisional `/`.
    - `docs/roadmap.md`: estado de la spec de la Etapa 0.

    En `CLAUDE.md`, reemplazar la sección Commands con la tabla de esta spec. En `README.md` y `README.es.md`, agregar la configuración local:
    - `.env.local` a partir de `.env.example`;
    - `npm run db:start`;
    - el usuario de prueba;
    - cómo un administrador crea un usuario en el panel de Supabase.
13. **Despliegue.** Este paso es configuración manual en Vercel y Supabase:
    - Desactivar el registro en los proyectos de Supabase de prueba y producción (Authentication → Sign In / Providers).
    - Importar el repositorio de GitHub en Vercel.
    - Configurar `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`: valores del proyecto de prueba para Preview y del proyecto de producción para Production.
    - Crear un usuario en cada proyecto desde el panel de Supabase.
    - Poner la Site URL de Supabase Auth en la URL de producción de Vercel.

    Verificación: el despliegue de preview del pull request permite iniciar sesión con el usuario de prueba.

## Criterios de aceptación

- [x] `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` pasan localmente.
- [x] El workflow de CI se ejecuta en el pull request y todas sus revisiones pasan. *(PR #1 y el push a `main`: ambos en verde.)*
- [x] `npm run build` falla con un mensaje que nombra la variable cuando falta `NEXT_PUBLIC_SUPABASE_URL`.
- [x] Con Supabase local corriendo y sin sesión, abrir `/` redirige a `/login`.
- [x] Sin sesión, abrir cualquier otra ruta (p. ej. `/clients`) redirige a `/login`.
- [x] Iniciar sesión con `admin@example.com` / `password123` localmente llega a `/` y muestra ese correo en el layout.
- [x] Iniciar sesión con una contraseña incorrecta muestra "Correo o contraseña incorrectos." y conserva el correo escrito.
- [x] Enviar un correo inválido muestra "Escribe un correo válido." junto al campo sin llamar a Supabase.
- [x] Con sesión, abrir `/login` redirige a `/`.
- [x] "Cerrar sesión" termina la sesión; abrir `/` después redirige a `/login`.
- [x] Una petición de registro a Supabase Auth local (`POST /auth/v1/signup`) es rechazada.
- [x] El registro está desactivado en los proyectos de Supabase de prueba y producción. *(Confirmado por el equipo, 2026-12-10; también se leyó `disable_signup = true` en la configuración de auth del proyecto vinculado.)*
- [x] `SUPABASE_SERVICE_ROLE_KEY` no aparece en ningún lugar de `src/` y no se sube ningún archivo `.env*.local`.
- [x] El texto de la interfaz en `/login` y `/` está en español; `<html lang="es-MX">`.
- [x] Cada módulo creado en `src/` tiene un encabezado TSDoc y cada función, componente, acción y esquema exportado tiene un comentario TSDoc. Se excluyen los archivos de shadcn/ui de terceros en `src/components/ui/`.
- [x] El despliegue de preview de Vercel del pull request permite iniciar sesión con un usuario del proyecto de prueba. *(Aceptado por el equipo, 2026-12-10: no hubo preview porque Vercel se conectó después de hacer merge del PR #1; en su lugar se confirmó el inicio de sesión con un usuario de prueba en el despliegue de producción. El preview se prueba por primera vez con el siguiente pull request.)*
- [x] Después de hacer merge a `main`, el despliegue de producción permite iniciar sesión con un usuario de producción y redirige `/` a `/login` sin sesión (M1). *(Redirecciones revisadas en la URL de producción; inicio de sesión confirmado por el equipo, 2026-12-10.)*
- [x] `docs/architecture.md`, `docs/ui-ux.md`, `docs/roadmap.md`, sus copias en `docs/es/`, `CLAUDE.md` y ambos README están actualizados.

## Decisiones

- **Sí:** solo login y logout. Es lo mínimo para M1. **No:** recuperar o cambiar contraseña; un administrador restablece contraseñas en el panel de Supabase, lo que evita URLs de redirección y plantillas de correo por ahora.
- **Sí:** usuarios creados por un administrador en el panel de Supabase; un usuario ficticio en `seed.sql` para trabajo local. **No:** un script para crear usuarios; necesitaría la service role key y más código para una tarea poco frecuente.
- **Sí:** el inicio `/` como página provisional protegida dentro del layout `(app)`. La Etapa 1 solo agrega enlaces al menú. **No:** una página suelta sin layout, que solo movería trabajo a la Etapa 1.
- **Sí:** siempre redirigir a `/` después del login. **No:** `?next=` por ahora; solo hay una página protegida.
- **No:** utilidades de fechas de México en esta spec (YAGNI). Vitest se prueba con pruebas reales de `loginSchema` en lugar de una prueba vacía.
- **Sí:** npm. Ya está instalado y Vercel no necesita configuración extra. **No:** pnpm.
- **Sí:** Supabase local con la CLI y Docker, como dice [process.md §6](../../docs/es/process.md#6-entornos-y-base-de-datos). **No:** desarrollar directamente contra el proyecto remoto de prueba, que comparte datos y rompe la tabla de entornos.
- **Sí:** CI con GitHub Actions. Hace cumplir "no se hace merge con pruebas fallando o build roto" ([process.md §5](../../docs/es/process.md#5-git-y-despliegue)). **No:** depender solo del build de Vercel, que no ejecuta pruebas ni lint.
- **Sí:** Vercel Hobby por ahora. **No:** decidir Pro ahora; el plan importa para los horarios del cron y los términos comerciales, que se revisan antes de la Etapa 6.
- **No:** migraciones ni tablas en esta spec. Aún no hay datos de la aplicación; `supabase/migrations/` queda vacía.
- **No:** cliente con service role ni `SUPABASE_SERVICE_ROLE_KEY` todavía (YAGNI). Lo agrega la primera spec que lo necesite.
- **Sí:** solo los componentes de shadcn/ui que el login necesita (`button`, `input`, `label`, `card`). Los demás llegan con sus pantallas.
- **Sí:** la última versión estable de Next.js. Las versiones recientes renombraron `middleware.ts` a `proxy.ts`; la implementación usa el nombre que exija la versión instalada. Los documentos lo siguen llamando "middleware".
- **Sí:** `supabase/config.jsonc`, el formato que genera la CLI de Supabase instalada (3.x). **No:** forzar el antiguo `config.toml`. El ajuste (`enable_signup`) es el mismo. *(Agregada 2026-12-10.)*
- **Sí:** `typecheck` ejecuta `next typegen` antes de `tsc --noEmit`. **No:** solo `tsc --noEmit`, que falla en un clon nuevo y en CI porque los tipos de rutas (`LayoutProps`) se generan dentro de `.next/`. *(Agregada 2026-12-10.)*
- **Sí:** `signIn` devuelve un `LoginState` (correo escrito, un mensaje por campo, error general), validado en el servidor como pide [ui-ux.md §3](../../docs/es/ui-ux.md#3-patrones-comunes). **No:** `ActionResult`, cuyo único texto `error` no puede mostrar errores junto a cada campo. Las demás acciones siguen usando `ActionResult`. *(Agregada 2026-12-10.)*
- **Sí:** los archivos de shadcn/ui en `src/components/ui/` se tratan como código de terceros sin encabezado TSDoc, porque [coding-guidelines.md §3](../../docs/es/coding-guidelines.md#3-nextjs-app-router) dice que no se editan salvo estilos. **No:** agregar encabezados a archivos generados. *(Agregada 2026-12-10.)*
- **Sí:** iniciar sesión con una Server Action usando el cliente de Supabase del servidor. **No:** un cliente de Supabase del navegador, que nada necesita todavía.

## Riesgos

| Riesgo | Mitigación |
|---|---|
| Dejar el registro activado en un proyecto remoto de Supabase permite que cualquiera cree una cuenta | Desactivarlo es tarea del paso 13 y criterio de aceptación en ambos proyectos |
| Las variables públicas de relleno en CI ocultan un despliegue mal configurado | El inicio de sesión en preview y en producción son criterios de aceptación separados |
| Next.js renombra o cambia la API del interceptor entre versiones | Usar la API documentada de la versión instalada; registrar el nombre real del archivo en `docs/architecture.md` |
| Escribir el usuario del seed directo en `auth.users` se rompe con una actualización de la CLI de Supabase | El seed solo afecta el trabajo local; si se rompe, crear el usuario en Studio local y actualizar `seed.sql` |
| Los términos de Vercel Hobby son para uso no comercial | Aceptado para la Etapa 0; la decisión del plan se toma antes de la Etapa 6 |

## Lo que **no** está en esta spec

- Recuperar o cambiar contraseña.
- Gestión de usuarios desde la app, roles o permisos.
- Cualquier tabla, migración, política RLS o tipos generados.
- Service role key, Resend, cron y utilidades de fechas de México.
- Redirigir a la ruta solicitada después del login.

Cada una de esas, si llega, va en su propia spec.
