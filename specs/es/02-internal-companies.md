[English](../02-internal-companies.md) · **Español**

# SPEC 02 — Empresas internas

> Traducción de `specs/02-internal-companies.md`. Si difieren, manda la versión en inglés.

> **Status:** Approved
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-10
> **Objetivo:** Permitir a los usuarios con sesión listar, buscar, crear, editar, desactivar y reactivar empresas internas, guardadas en Supabase con RLS.

## Por qué existe esta spec

Abre la Stage 1 ([roadmap](../../docs/es/roadmap.md)) con el catálogo más simple: las empresas internas (nuestras propias empresas, ver [glossary.md](../../docs/glossary.md)). También es la primera spec con una tabla de aplicación, así que introduce la primera migración, los tipos generados de Supabase, datos falsos en el seed y los patrones de lista y formulario ([ui-ux.md §3](../../docs/es/ui-ux.md)) que siguen las pantallas posteriores.

## Alcance

**Dentro:**

- Una migración que crea `internal_companies` como en [database.md](../../docs/es/database.md), más:
  - nombre único sin distinguir mayúsculas, contando las filas inactivas;
  - un check de longitud en `name`;
  - RLS activado, con políticas `select`, `insert`, `update` y `delete` para `authenticated` y nada para `anon`.
- Tipos generados de Supabase (`npm run db:types`) en `src/lib/db/database.types.ts`.
- Empresas internas falsas en `supabase/seed.sql`, suficientes para ver la paginación.
- La sección **Empresas internas** en `/internal-companies`, con lista, página "nueva" y página "editar" (campo: nombre).
- En la lista:
  - búsqueda por nombre (contiene, sin distinguir mayúsculas) en la URL (`?q=`);
  - filtro de estado **Activas / Inactivas / Todas** en la URL (`?status=`), por defecto **Activas**;
  - paginación del lado del servidor, 25 por página, con **Anterior / Siguiente** y "Página N de M" (`?page=`);
  - orden por nombre;
  - menú de acciones por fila: **Editar**, y **Desactivar** (filas activas) o **Reactivar** (filas inactivas);
  - tabla en escritorio y tarjetas apiladas en teléfono;
  - estado vacío, estado "sin resultados" y skeleton de carga.
- Desactivación como borrado lógico ([BR-13](../../docs/es/business-rules.md)) con diálogo de confirmación que nombra la empresa; reactivación sin diálogo.
- Enlace "Empresas internas" en el menú lateral (escritorio y móvil).
- Toasts de éxito (shadcn/ui `sonner`).
- Actualización de los documentos globales (y sus copias en `docs/es/`) que esta spec cambia.

**Fuera de alcance (para specs futuras):**

- Empresas cliente (`client_companies`): spec `03-client-companies`.
- Borrado físico desde la app. La política RLS `delete` existe, pero ninguna pantalla ni acción la usa.
- Búsqueda que ignore acentos (`unaccent`).
- Plantillas por empresa interna (Stage 2).
- Resaltar el enlace activo del menú.
- Importación desde hoja de cálculo (Stage 5).

## Modelo de datos

### Migración `supabase/migrations/<timestamp>_internal_companies.sql`

```sql
create table internal_companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index internal_companies_name_uniq on internal_companies (lower(name));

alter table internal_companies enable row level security;
-- Políticas select, insert, update y delete
-- `to authenticated using (true) with check (true)`. Ninguna política para anon.
```

La unicidad cuenta las empresas inactivas a propósito: una empresa inactiva se reactiva en vez de crearse de nuevo.

### Esquema de formulario

`src/app/(app)/internal-companies/schema.ts`:

```ts
const internalCompanySchema = z.object({
  name: z.string().trim().min(1).max(100),
  // min: "Escribe el nombre."  max: "El nombre no puede pasar de 100 caracteres."
});
type InternalCompanyInput = z.infer<typeof internalCompanySchema>;
```

### Estado del formulario

Las acciones de crear y editar devuelven un estado de formulario, con la misma forma que `LoginState` de la spec 01, porque el formulario muestra el error junto al campo y conserva el valor escrito:

```ts
type InternalCompanyFormState = {
  values: { name: string };          // valor escrito, se conserva tras un error
  fieldErrors?: { name?: string };   // mensaje de Zod o de nombre duplicado
  error?: string;                    // error general
  ok?: true;                         // guardado: el formulario muestra un toast y va a la lista
};
```

Un nombre duplicado (violación de unicidad de Postgres `23505`) llena `fieldErrors.name`:

- Si la empresa existente está activa: "Ya existe una empresa con ese nombre."
- Si está inactiva: "Ya existe una empresa inactiva con ese nombre. Reactívala desde la lista."

Desactivar y reactivar devuelven `ActionResult` (`src/lib/action-result.ts`).

### Parámetros de lista

`src/lib/list-params.ts` (puro, con pruebas):

```ts
const PAGE_SIZE = 25;
type StatusFilter = 'active' | 'inactive' | 'all';
parseStatusFilter(raw: string | string[] | undefined): StatusFilter  // cualquier valor desconocido → 'active'
parsePage(raw: string | string[] | undefined): number                // cualquier cosa que no sea entero positivo → 1
getPageRange(page: number): { from: number; to: number }             // inclusivo, base 0, para .range()
getTotalPages(total: number): number                                 // al menos 1
```

Una página mayor que la última muestra la última. Cambiar la búsqueda o el filtro regresa a la página 1. En el término de búsqueda se escapan `%` y `_`, para que coincidan literalmente.

### Acceso a datos

`src/lib/db/internal-companies.ts` (solo servidor, con el cliente de sesión de `supabase-server.ts`, tipado con `database.types.ts`):

```ts
listInternalCompanies({ q, status, page }): Promise<{ rows: InternalCompany[]; total: number; page: number }>
getInternalCompany(id): Promise<InternalCompany | null>
insertInternalCompany(input): Promise<...>   // devuelve el id nuevo o el caso de nombre duplicado
updateInternalCompany(id, input): Promise<...>
setInternalCompanyActive(id, active): Promise<void>
```

`InternalCompany` viene de `database.types.ts`, no se escribe a mano.

### Comandos

Script nuevo, agregado a la tabla de comandos de `CLAUDE.md`:

| Script | Ejecuta |
|---|---|
| `npm run db:types` | `supabase gen types typescript --local > src/lib/db/database.types.ts` |

### Seed

`supabase/seed.sql` agrega solo datos falsos: 30 empresas internas, de "Empresa interna 01" a "Empresa interna 30". Dos de ellas ("Empresa interna 29" y "Empresa interna 30") están inactivas, así que 28 están activas.

### Textos de la interfaz

| Dónde | Texto |
|---|---|
| Menú y títulos | "Empresas internas", "Nueva empresa interna", "Editar empresa interna" |
| Lista | Botón "Agregar"; placeholder de búsqueda "Buscar por nombre"; botón "Buscar"; filtros "Activas", "Inactivas", "Todas"; badges "Activa", "Inactiva"; columnas "Nombre", "Estado" |
| Acciones por fila | "Editar", "Desactivar", "Reactivar" |
| Paginación | "Anterior", "Siguiente", "Página N de M" |
| Estado vacío | "No hay empresas internas." + "Agregar empresa interna" |
| Sin resultados | "No hay resultados para «q»." |
| Formulario | Campo "Nombre" (obligatorio); botones "Guardar", "Cancelar" |
| Diálogo de desactivar | Título "¿Desactivar «Nombre»?"; texto "Dejará de aparecer en la lista de activas. Puedes reactivarla después."; botones "Cancelar", "Desactivar" |
| Toasts | "Empresa guardada.", "Empresa desactivada.", "Empresa reactivada." |

### Estructura resultante

```
supabase/
  migrations/<timestamp>_internal_companies.sql
  seed.sql                         + empresas internas falsas
src/
  app/
    layout.tsx                     + <Toaster />
    (app)/
      layout.tsx                   + enlace "Empresas internas" en el menú
      internal-companies/
        page.tsx, loading.tsx, actions.ts, schema.ts, schema.test.ts
        new/page.tsx
        [id]/edit/page.tsx
        _components/
          internal-company-form.tsx
          internal-company-row-actions.tsx
          search-box.tsx           formulario GET con ?q=
          status-filter.tsx        enlaces Activas / Inactivas / Todas
          pagination-links.tsx     Anterior / Siguiente y "Página N de M"
  components/ui/                   + table, badge, dropdown-menu, alert-dialog, sonner, skeleton
  lib/
    list-params.ts, list-params.test.ts
    db/database.types.ts           generado
    db/internal-companies.ts
```

## Plan de implementación

1. **Migración.** Crear `supabase/migrations/<timestamp>_internal_companies.sql` con la tabla, el índice único de nombre, el check, RLS y las cuatro políticas ([Modelo de datos](#modelo-de-datos)). Verificación: `npm run db:reset` la aplica. En Studio local la tabla muestra RLS activado. Un `select` por REST solo con la anon key no devuelve filas, e insertar "acme" después de "ACME" falla.
2. **Seed y tipos generados.**
   - Agregar las 30 empresas internas falsas a `supabase/seed.sql`.
   - Agregar el script `db:types` y generar `src/lib/db/database.types.ts`.
   - Agregar ese archivo a `.prettierignore` y excluirlo de la regla de TSDoc por ser generado.

   Verificación: `npm run db:reset` carga 30 empresas internas, y `npm run typecheck` pasa.
3. **Parámetros de lista.** Crear `src/lib/list-params.ts` y `list-params.test.ts`. Las pruebas cubren:
   - `status` desconocido, ausente o repetido → `active`;
   - `page` igual a `0`, negativo, `abc` o `2.5` → `1`;
   - rangos de las páginas 1 y 2;
   - total de páginas para 0, 25 y 26 filas.

   Verificación: `npm test` pasa.
4. **Acceso a datos.** Crear `src/lib/db/internal-companies.ts` con las funciones de [Modelo de datos](#modelo-de-datos). Incluyen búsqueda con comodines escapados, filtro de estado, rango de página con conteo exacto y ajuste a la última página, y el caso de nombre duplicado (activa o inactiva). Verificación: `npm run typecheck` y `npm run build` pasan.
5. **Componentes de shadcn/ui y toasts.** Agregar `table`, `badge`, `dropdown-menu`, `alert-dialog`, `sonner` y `skeleton`, y poner `<Toaster />` en el layout raíz. Verificación: `npm run build` pasa.
6. **Página de lista.** Crear `/internal-companies` (`page.tsx`, `loading.tsx`) con `search-box.tsx`, `status-filter.tsx` y `pagination-links.tsx`. Son enlaces y formularios GET que conservan los demás parámetros de la URL, sin estado en el cliente. Agregar el diseño tabla/tarjetas, los estados vacío y sin resultados, y el enlace "Empresas internas" en el menú. Verificación: con el seed, la lista muestra la página 1 de 2, la búsqueda y el filtro funcionan, y el enlace del menú la abre.
7. **Crear, editar, desactivar y reactivar.**
   - Crear `schema.ts` + `schema.test.ts`. Las pruebas cubren el recorte de espacios, un nombre vacío y uno de 101 caracteres.
   - Crear `actions.ts` con `createInternalCompany`, `updateInternalCompany`, `deactivateInternalCompany` y `reactivateInternalCompany`. Cada acción llama a `requireUser()`, valida con Zod (y el id con `z.uuid()`) y llama a `revalidatePath`.
   - Crear las páginas "nueva" y "editar". Editar muestra `notFound()` con un id desconocido o inválido.
   - Crear `internal-company-form.tsx` e `internal-company-row-actions.tsx` (componentes cliente), con el diálogo de desactivar y los toasts.

   Verificación: en el navegador, crear, editar, desactivar y reactivar una empresa; probar un nombre duplicado con otras mayúsculas; `npm test` pasa.
8. **Documentación.** Actualizar cada documento de abajo y su copia en `docs/es/`, subiendo la versión y agregando una línea de "Cambios":
   - `docs/database.md`:
     - el índice único de nombre y el check de longitud de `internal_companies`;
     - sus políticas RLS, `select`/`insert`/`update`/`delete` para `authenticated`. Siguen siendo "leer y escribir"; la app nunca borra físicamente.
   - `docs/ui-ux.md` §3:
     - filtro de estado Activas / Inactivas / Todas, por defecto Activas;
     - paginación con Anterior / Siguiente, 25 por página, página en la URL;
     - búsqueda como formulario GET en la URL;
     - reactivación sin diálogo.
   - `docs/architecture.md` §3: `list-params.ts`, `db/database.types.ts` (generado con `npm run db:types`) y los archivos de datos `db/<tabla>.ts`.
   - `docs/roadmap.md`:
     - las specs planeadas de la Stage 1 pasan a ser `02-internal-companies`, `03-client-companies` y `04-clients`;
     - las specs planeadas de las etapas posteriores suben un número;
     - el estado de `02-internal-companies`.

   En `CLAUDE.md`, agregar `npm run db:types` a la tabla de comandos. En `README.md` y `README.es.md`, indicar que se ejecute `npm run db:types` después de cambiar una migración.

## Criterios de aceptación

- [ ] `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` pasan en local, y el workflow de CI pasa en el pull request. **Pendiente:** las comprobaciones locales pasan; el CI corre al abrir el pull request.
- [x] `npm run db:reset` aplica la migración y el seed sin errores; `internal_companies` tiene 30 filas, 28 activas.
- [x] RLS está activado en `internal_companies`; una petición solo con la anon key (sin sesión) no lee filas y no puede insertar.
- [x] La base de datos rechaza una segunda empresa interna cuyo nombre solo difiere en mayúsculas.
- [x] `src/lib/db/database.types.ts` se genera con `npm run db:types`, y `src/lib/db/internal-companies.ts` usa su tipo de fila (sin tipo de fila escrito a mano).
- [x] `npm test` cubre `list-params.ts` e `internalCompanySchema` con los casos de los pasos 3 y 7.
- [x] El menú lateral (escritorio y móvil) tiene un enlace "Empresas internas" que abre `/internal-companies`.
- [x] La lista muestra por defecto solo empresas activas, ordenadas por nombre; "Inactivas" y "Todas" muestran las filas correspondientes con badges "Activa" / "Inactiva".
- [x] Buscar "interna 1" con "Todas" muestra exactamente "Empresa interna 10" a "Empresa interna 19", y `q`, `status` y `page` están en la URL.
- [x] Con el seed, la lista muestra 25 filas en la página 1 y 3 en la página 2. Se muestra "Página 1 de 2", "Anterior" está deshabilitado en la página 1 y "Siguiente" en la última. `?page=99` muestra la última página y `?page=abc` la página 1.
- [x] Una búsqueda sin coincidencias muestra "No hay resultados para «q»."; sin ninguna empresa, la lista muestra el estado vacío con "Agregar empresa interna".
- [x] Crear una empresa con nombre válido muestra "Empresa guardada." y la empresa aparece en la lista.
- [x] Un nombre vacío muestra "Escribe el nombre." junto al campo. Un nombre de 101 caracteres muestra "El nombre no puede pasar de 100 caracteres.", y se conserva el valor escrito.
- [x] Crear o renombrar con el nombre de una empresa activa (en cualquier combinación de mayúsculas) muestra "Ya existe una empresa con ese nombre."; con una empresa inactiva, "Ya existe una empresa inactiva con ese nombre. Reactívala desde la lista."
- [x] Editar una empresa cambia su nombre; `/internal-companies/<uuid-desconocido>/edit` y `/internal-companies/abc/edit` muestran la página de no encontrado.
- [x] "Desactivar" abre un diálogo que nombra la empresa. Confirmar pone `active = false`, muestra "Empresa desactivada." y la fila sale de la lista "Activas"; "Cancelar" no cambia nada.
- [x] "Reactivar" en una empresa inactiva pone `active = true` y muestra "Empresa reactivada."
- [x] En una pantalla de ancho de teléfono, la lista muestra tarjetas apiladas sin scroll horizontal.
- [x] Cada Server Action verifica la sesión y valida la entrada con Zod en el servidor.
- [x] Cada módulo creado tiene un encabezado TSDoc y cada función, componente, acción, tipo y esquema exportado tiene comentario TSDoc. Se excluyen los archivos de terceros en `src/components/ui/` y el generado `database.types.ts`.
- [x] `docs/database.md`, `docs/ui-ux.md`, `docs/architecture.md`, `docs/roadmap.md`, sus copias en `docs/es/`, `CLAUDE.md` y ambos README están actualizados.

## Decisiones

- **Sí:** esta spec cubre solo empresas internas; las empresas cliente tienen su propia spec (`03-client-companies`). **No:** ambos catálogos de empresas en una spec, que mezclaba dos tablas y dos secciones. *(Cambiado 2026-12-10: el primer borrador, `02-companies`, cubría ambos.)*
- **Sí:** las empresas inactivas siguen visibles con el filtro "Inactivas" / "Todas" y se pueden reactivar. **No:** ocultarlas para siempre, lo que dejaría los errores corregibles solo en la base de datos.
- **Sí:** nombres únicos sin distinguir mayúsculas, incluyendo filas inactivas, con un índice único sobre `lower(name)` y un mensaje que lleva a reactivar. **No:** unicidad solo entre activas, que permite dos "ACME" tras una reactivación. **No:** sin unicidad, que vuelve ambiguos los nombres de empresa.
- **Sí:** "nueva" y "editar" como páginas propias. **No:** un diálogo sobre la lista, que necesita más código cliente para un formulario de un campo.
- **Sí:** búsqueda, filtro de estado y paginación del lado del servidor (25 por página, Anterior / Siguiente), como decidió el equipo, aunque probablemente haya pocas empresas internas. El seed tiene 30 empresas para poder verificar la paginación. **No:** "cargar más", que necesita estado en el cliente.
- **Sí:** búsqueda "contiene" sin distinguir mayúsculas (`ilike`). **No:** búsqueda que ignore acentos; necesita la extensión `unaccent` y una función envoltorio inmutable.
- **Sí:** búsqueda, filtro y paginación como parámetros de URL leídos por el Server Component (formularios GET y enlaces). **No:** estado en el cliente ni búsqueda en vivo.
- **Sí:** `search-box`, `status-filter` y `pagination-links` junto a la ruta, en `internal-companies/_components/`, porque es su único uso. Pasan a `src/components/` cuando otra lista los necesite ([coding-guidelines.md §2 y §3](../../docs/es/coding-guidelines.md)). `list-params.ts` vive en `src/lib/` porque es lógica pura con pruebas.
- **Sí:** políticas RLS `select`, `insert`, `update` y `delete` para `authenticated`, como eligió el equipo y en línea con [database.md](../../docs/es/database.md) ("leer y escribir todas las tablas"). La app solo hace borrado lógico ([BR-13](../../docs/es/business-rules.md)).
- **Sí:** tipos generados de Supabase desde esta spec, como pide [coding-guidelines.md §4](../../docs/es/coding-guidelines.md) en cuanto existe una tabla.
- **Sí:** las acciones de crear y editar devuelven un `InternalCompanyFormState`, como `signIn` con `LoginState`, para mostrar el error junto al campo y conservar el valor escrito. Desactivar y reactivar devuelven `ActionResult`.
- **Sí:** nombre de 1 a 100 caracteres, recortado, aplicado tanto en Zod como con un check en la base de datos.
- **No:** resaltado del enlace activo en el menú ni borrado físico desde la app (YAGNI para esta spec).

## Riesgos

| Riesgo | Mitigación |
|---|---|
| Supabase devuelve error si el rango pedido pasa de la última fila | La función de datos ajusta la página a la última antes de pedir el rango; se prueba con `?page=99` en los criterios de aceptación |
| Una política `delete` permite borrar físicamente desde fuera de la app (p. ej. la API con una sesión de usuario) | Aceptado por el equipo; la app no ofrece borrar y los usuarios solo los crea un administrador |
| `%` o `_` en el término de búsqueda actúan como comodines | Se escapan antes de llamar a `ilike` |
| Los tipos generados se desfasan de las migraciones | `npm run db:types` después de cada migración, documentado en los README; typecheck falla si cambian columnas usadas |

## Lo que **no** está en esta spec

- Empresas cliente.
- Borrado físico desde la app.
- Búsqueda que ignore acentos.
- Plantillas por empresa interna e importación desde hoja de cálculo.

Cada una de esas cosas, si llega, va en su propia spec.
