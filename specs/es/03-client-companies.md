[English](../03-client-companies.md) · **Español**

# SPEC 03 — Empresas cliente

> Traducción de `specs/03-client-companies.md`. Si difieren, manda la versión en inglés.

> **Status:** Implemented
> **Depende de:** SPEC 02
> **Fecha:** 2026-12-11
> **Objetivo:** Permitir a los usuarios con sesión listar, buscar, crear, editar, desactivar y reactivar empresas cliente (nombre y notas opcionales), guardadas en Supabase con RLS.

## Por qué existe esta spec

Es la segunda spec de la Etapa 1 ([roadmap](../../docs/es/roadmap.md)). Las empresas cliente son las empresas a las que pertenecen los clientes; un cliente tiene como máximo una, y varios clientes pueden compartirla ([glossary.md](../../docs/glossary.md)). El catálogo debe existir antes de `04-clients`, que liga los clientes con él. Sigue los patrones de lista y formulario de la [spec 02](02-internal-companies.md) y mueve los controles de lista compartidos a `src/components/` ahora que una segunda lista los necesita.

## Alcance

**Incluye:**

- Una migración que crea `client_companies` como en [database.md](../../docs/es/database.md), más:
  - un check de longitud en `name` (1–100) y en `notes` (máximo 500);
  - nombre único sin distinguir mayúsculas, contando inactivas;
  - RLS activado, con políticas `select`, `insert`, `update` y `delete` para `authenticated` y nada para `anon`;
  - privilegios de tabla para `authenticated` y ninguno para `anon`, en la misma migración ([database.md, Row Level Security](../../docs/es/database.md)).
- Tipos de Supabase regenerados (`npm run db:types`).
- 30 empresas cliente falsas en `supabase/seed.sql`.
- Mover `search-box`, `status-filter` y `pagination-links` de `internal-companies/_components/` a `src/components/`, con la ruta de la lista como prop, para que ambas listas los usen.
- La sección **Empresas cliente** en `/client-companies`, con lista, página "nueva" y página "editar" (campos: nombre, notas). La lista se comporta como la de empresas internas de la spec 02:
  - búsqueda solo por nombre (contiene, sin distinguir mayúsculas) en `?q=`;
  - filtro de estado **Activas / Inactivas / Todas** en `?status=`, por defecto **Activas**;
  - paginación en el servidor, 25 por página, en `?page=`;
  - orden por nombre; solo columnas nombre y estado (las notas no se muestran en la lista);
  - menú de acciones por fila: **Editar**, y **Desactivar** o **Reactivar**;
  - tabla en escritorio, tarjetas apiladas en teléfono;
  - estado vacío, estado "sin resultados" y skeleton de carga.
- Desactivación como borrado lógico ([BR-13](../../docs/es/business-rules.md)) con diálogo de confirmación; reactivación sin diálogo.
- Enlace "Empresas cliente" en el menú lateral (escritorio y móvil).
- Actualización de los documentos globales (y sus copias en `docs/es/`) que esta spec cambia.

**Fuera de alcance (para specs futuras):**

- Clientes (`clients`): spec `04-clients`.
- Bloquear la desactivación de una empresa con clientes activos ([BR-12](../../docs/es/business-rules.md)): la spec `04-clients` lo agrega a ambos catálogos de empresas cuando exista la tabla `clients`. Hasta entonces, desactivar siempre se permite.
- Mostrar notas en la lista o buscar por notas.
- Borrado físico desde la app. La política RLS `delete` existe, pero ninguna pantalla ni acción la usa.
- Búsqueda que ignore acentos.
- Resaltar el enlace activo del menú.
- Importación desde hoja de cálculo (Etapa 5).

## Modelo de datos

### Migración `supabase/migrations/<timestamp>_client_companies.sql`

```sql
create table client_companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  notes text check (notes is null or char_length(notes) between 1 and 500),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index client_companies_name_uniq on client_companies (lower(name));

alter table client_companies enable row level security;
-- Políticas select, insert, update y delete
-- `to authenticated using (true) with check (true)`. Ninguna para anon.

grant select, insert, update, delete on public.client_companies to authenticated;
revoke all on public.client_companies from anon;
```

La unicidad cuenta las empresas inactivas a propósito, como en la spec 02: una empresa inactiva se reactiva en vez de crearse de nuevo. Una empresa cliente puede llamarse igual que una empresa interna; son tablas distintas.

Las notas vacías se guardan como `null`, nunca como cadena vacía (por eso el check `between 1 and 500`).

### Esquema del formulario

`src/app/(app)/client-companies/schema.ts`:

```ts
const clientCompanySchema = z.object({
  name: z.string().trim().min(1).max(100),
  // min: "Escribe el nombre."  max: "El nombre no puede pasar de 100 caracteres."
  notes: z.string().trim().max(500).transform((v) => (v === "" ? null : v)),
  // max: "Las notas no pueden pasar de 500 caracteres."
});
type ClientCompanyInput = z.infer<typeof clientCompanySchema>;
```

### Estado del formulario

Misma forma que `InternalCompanyFormState` de la spec 02:

```ts
type ClientCompanyFormState = {
  values: { name: string; notes: string };          // valores escritos, se conservan tras un error
  fieldErrors?: { name?: string; notes?: string };  // mensaje de Zod o de nombre duplicado
  error?: string;                                   // error general
  ok?: true;                                        // guardado: toast y regreso a la lista
};
```

Un nombre duplicado (Postgres `23505`) llena `fieldErrors.name` con los mensajes de la spec 02: "Ya existe una empresa con ese nombre." (activa) o "Ya existe una empresa inactiva con ese nombre. Reactívala desde la lista." (inactiva).

Desactivar y reactivar devuelven `ActionResult` (`src/lib/action-result.ts`).

### Controles de lista compartidos

Se mueven de `src/app/(app)/internal-companies/_components/` a `src/components/`, con el mismo comportamiento. Cada uno recibe la ruta de la lista en vez del `/internal-companies` fijo:

```ts
SearchBox({ basePath, q, status })
StatusFilterLinks({ basePath, q, status })        // demás props sin cambio
PaginationLinks({ basePath, q, status, page, totalPages })
```

`list-params.ts` no cambia.

### Acceso a datos

`src/lib/db/client-companies.ts` (solo servidor, cliente de sesión, tipado con `database.types.ts`), igual que `internal-companies.ts`:

```ts
listClientCompanies({ q, status, page }): Promise<{ rows: ClientCompany[]; total: number; page: number }>
getClientCompany(id): Promise<ClientCompany | null>
insertClientCompany(input): Promise<...>   // id nuevo o el caso de nombre duplicado
updateClientCompany(id, input): Promise<...>
setClientCompanyActive(id, active): Promise<void>
```

`ClientCompany` viene de `database.types.ts`. Búsqueda, filtro, comodines escapados y ajuste de página funcionan como en la spec 02.

### Seed

`supabase/seed.sql` agrega solo datos falsos: 30 empresas cliente, "Empresa cliente 01" a "Empresa cliente 30". "Empresa cliente 29" y "Empresa cliente 30" están inactivas, así que 28 están activas. Una de cada cinco (05, 10, 15, 20, 25, 30) tiene la nota "Nota de prueba."; las demás tienen `null`.

### Textos de la interfaz

| Dónde | Texto |
|---|---|
| Menú y títulos | "Empresas cliente", "Nueva empresa cliente", "Editar empresa cliente" |
| Lista | Como en la spec 02: "Agregar", "Buscar por nombre", "Buscar", "Activas", "Inactivas", "Todas", "Activa", "Inactiva", columnas "Nombre", "Estado" |
| Acciones por fila | "Editar", "Desactivar", "Reactivar" |
| Paginación | "Anterior", "Siguiente", "Página N de M" |
| Estado vacío | "No hay empresas cliente." + "Agregar empresa cliente" |
| Sin resultados | "No hay resultados para «q»." |
| Formulario | Campo "Nombre" (obligatorio); campo "Notas" (opcional, varias líneas); botones "Guardar", "Cancelar" |
| Diálogo de desactivar | Título "¿Desactivar «Nombre»?"; texto "Dejará de aparecer en la lista de activas. Puedes reactivarla después."; botones "Cancelar", "Desactivar" |
| Toasts | "Empresa guardada.", "Empresa desactivada.", "Empresa reactivada." |

### Estructura resultante

```
supabase/
  migrations/<timestamp>_client_companies.sql
  seed.sql                         + empresas cliente falsas
src/
  app/(app)/
    layout.tsx                     + enlace "Empresas cliente" en el menú
    internal-companies/
      page.tsx                     importa los controles desde src/components/
      _components/                 - search-box, status-filter, pagination-links (movidos)
    client-companies/
      page.tsx, loading.tsx, actions.ts, schema.ts, schema.test.ts
      new/page.tsx
      [id]/edit/page.tsx
      _components/
        client-company-form.tsx
        client-company-row-actions.tsx
  components/
    search-box.tsx, status-filter.tsx, pagination-links.tsx   (movidos, con basePath)
    ui/                            + textarea
  lib/db/
    database.types.ts              regenerado
    client-companies.ts
```

## Plan de implementación

1. **Migración.** Crear `supabase/migrations/<timestamp>_client_companies.sql` con la tabla, checks, índice único, RLS, las cuatro políticas y los grants ([Modelo de datos](#modelo-de-datos)). Verificar: `npm run db:reset` la aplica; Studio local muestra RLS activado; un `select` REST solo con la llave anon no devuelve filas; insertar "acme" después de "ACME" falla; insertar `notes = ''` falla.
2. **Seed y tipos generados.** Agregar las 30 empresas cliente falsas a `supabase/seed.sql` y correr `npm run db:types`. Verificar: `npm run db:reset` carga 30 empresas cliente (28 activas, 6 con notas) y `npm run typecheck` pasa.
3. **Mover los controles de lista compartidos.** Mover `search-box.tsx`, `status-filter.tsx` y `pagination-links.tsx` a `src/components/`, agregar la prop `basePath`, actualizar su TSDoc y actualizar `internal-companies/page.tsx`. Verificar: `npm run typecheck`, `npm run lint` y `npm run build` pasan, y en el navegador la lista de empresas internas sigue buscando, filtrando y paginando igual.
4. **Acceso a datos.** Crear `src/lib/db/client-companies.ts` con las funciones del [Modelo de datos](#modelo-de-datos). Verificar: `npm run typecheck` y `npm run build` pasan.
5. **Página de lista.** Agregar el componente `textarea` de shadcn/ui (se usa en el paso 6). Crear `/client-companies` (`page.tsx`, `loading.tsx`) con los controles compartidos, la tabla/tarjetas, los estados vacío y sin resultados, y el enlace "Empresas cliente" en el menú. Verificar: con el seed, la lista muestra la página 1 de 2, búsqueda y filtro funcionan, y el enlace del menú la abre.
6. **Crear, editar, desactivar y reactivar.**
   - Crear `schema.ts` + `schema.test.ts`. Las pruebas cubren: recorte del nombre; nombre vacío; nombre de 101 caracteres; notas vacías o en blanco → `null`; notas recortadas; notas de 500 caracteres aceptadas; notas de 501 rechazadas.
   - Crear `actions.ts` con `createClientCompany`, `updateClientCompany`, `deactivateClientCompany` y `reactivateClientCompany`. Cada una llama `requireUser()`, valida con Zod (y el id con `z.uuid()`) y llama `revalidatePath`.
   - Crear las páginas "nueva" y "editar". Editar muestra `notFound()` para un id desconocido o inválido.
   - Crear `client-company-form.tsx` y `client-company-row-actions.tsx` (componentes cliente), con el diálogo de desactivar y los toasts.

   Verificar: en el navegador, crear una empresa con y sin notas, editar sus notas, borrarlas, desactivarla y reactivarla, e intentar un nombre duplicado con otras mayúsculas; `npm test` pasa.
7. **Documentación.** Actualizar cada documento y su copia en `docs/es/`, subiendo la versión y agregando una línea de "Cambios":
   - `docs/database.md`: los checks de longitud (nombre y notas) y el índice único sin distinguir mayúsculas en `client_companies`; sus políticas RLS y grants.
   - `docs/architecture.md` §3: `(app)/client-companies/`, `db/client-companies.ts` y los controles de lista compartidos en `src/components/`.
   - `docs/ui-ux.md` §3: los campos opcionales de varias líneas (notas) guardan un valor vacío como nada; los controles de lista son componentes compartidos.
   - `docs/roadmap.md`: el estado de `03-client-companies`.

## Criterios de aceptación

- [ ] `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` pasan localmente, y el workflow de CI pasa en el pull request.
- [ ] `npm run db:reset` aplica la migración y el seed sin errores; `client_companies` tiene 30 filas, 28 activas y 6 con notas.
- [ ] RLS está activado en `client_companies`; una petición solo con la llave anon no lee filas y no puede insertar.
- [ ] `authenticated` tiene privilegios `select`, `insert`, `update` y `delete` sobre `client_companies`; `anon` no tiene ninguno.
- [ ] La base de datos rechaza una segunda empresa cliente cuyo nombre solo difiere en mayúsculas, notas de más de 500 caracteres y notas de cadena vacía.
- [ ] `src/lib/db/client-companies.ts` usa el tipo de fila del `database.types.ts` regenerado (sin tipo de fila escrito a mano).
- [ ] `search-box.tsx`, `status-filter.tsx` y `pagination-links.tsx` viven en `src/components/`, ya no existen en `internal-companies/_components/` y ambas listas los usan.
- [ ] La lista de empresas internas sigue cumpliendo los criterios de búsqueda, filtro y paginación de la spec 02 (buscar "interna 1" con "Todas" muestra "Empresa interna 10" a "19"; `?page=99` muestra la última página).
- [ ] El menú lateral (escritorio y móvil) tiene un enlace "Empresas cliente" que abre `/client-companies`.
- [ ] La lista muestra solo empresas cliente activas por defecto, ordenadas por nombre, con columnas "Nombre" y "Estado"; "Inactivas" y "Todas" muestran las filas correspondientes con insignias "Activa" / "Inactiva".
- [ ] Buscar "cliente 1" con "Todas" muestra exactamente "Empresa cliente 10" a "Empresa cliente 19", y `q`, `status` y `page` están en la URL.
- [ ] Con el seed, la lista muestra 25 filas en la página 1 y 3 en la página 2, con "Página 1 de 2". `?page=99` muestra la última página y `?page=abc` la página 1.
- [ ] Una búsqueda sin coincidencias muestra "No hay resultados para «q»."; sin empresas cliente, la lista muestra el estado vacío con "Agregar empresa cliente".
- [ ] Crear una empresa cliente con nombre válido y sin notas muestra "Empresa guardada." y guarda `notes` como `null`; con notas, se guardan recortadas.
- [ ] Un nombre vacío muestra "Escribe el nombre."; uno de 101 caracteres muestra "El nombre no puede pasar de 100 caracteres."; notas de 501 caracteres muestran "Las notas no pueden pasar de 500 caracteres."; en los tres casos se conservan los valores escritos.
- [ ] Crear o renombrar con el nombre de una empresa cliente activa (cualquier mayúscula) muestra "Ya existe una empresa con ese nombre."; para una inactiva, "Ya existe una empresa inactiva con ese nombre. Reactívala desde la lista."
- [ ] Editar una empresa cliente muestra su nombre y notas actuales; borrar las notas guarda `null`. `/client-companies/<uuid-desconocido>/edit` y `/client-companies/abc/edit` muestran la página de no encontrado.
- [ ] "Desactivar" abre un diálogo que nombra la empresa. Confirmar pone `active = false`, muestra "Empresa desactivada." y la fila sale de "Activas"; "Cancelar" no cambia nada.
- [ ] "Reactivar" en una empresa cliente inactiva pone `active = true` y muestra "Empresa reactivada."
- [ ] En una pantalla de teléfono, la lista muestra tarjetas apiladas y el formulario no tiene scroll horizontal.
- [ ] Cada Server Action verifica la sesión y valida la entrada con Zod en el servidor.
- [ ] `npm test` cubre `clientCompanySchema` con los casos del paso 6.
- [ ] Cada módulo creado o movido tiene encabezado TSDoc y cada función, componente, acción, tipo y esquema exportado tiene comentario TSDoc (se excluyen `src/components/ui/` vendorizado y `database.types.ts` generado).
- [ ] `docs/database.md`, `docs/architecture.md`, `docs/ui-ux.md`, `docs/roadmap.md` y sus copias en `docs/es/` están actualizados.

## Decisiones

- **Sí:** mismo comportamiento de lista, formulario, unicidad y borrado lógico que la spec 02, para que ambos catálogos funcionen igual. **No:** un flujo distinto para empresas cliente.
- **Sí:** nombres únicos sin distinguir mayúsculas, contando inactivas, con el mensaje que sugiere reactivar. **No:** unicidad solo entre activas, o sin unicidad (mismas razones que la spec 02).
- **Sí:** notas opcionales, recortadas, máximo 500 caracteres, vacías se guardan como `null`, validadas por Zod y por un check en la base. Solo se muestran en el formulario. **No:** notas en la lista o en la búsqueda, que agregan una columna y un segundo campo de búsqueda con poco valor. **No:** 2000 caracteres; 500 bastan para una nota interna corta.
- **Sí:** mover `search-box`, `status-filter` y `pagination-links` a `src/components/` con una prop `basePath`, como planeó la spec 02 cuando una segunda lista los necesitara. **No:** una copia por sección, que `04-clients` convertiría en tres copias.
- **Sí:** formulario, componente de acciones por fila y archivo de datos propios (`client-companies.ts`). **No:** un componente o capa de datos genérico de "empresa" compartido con empresas internas; los formularios difieren (notas) y `04-clients` agrega checks distintos, así que compartir ahora es abstracción prematura.
- **Sí:** BR-12 (no desactivar con clientes activos) lo agrega `04-clients` a ambos catálogos. **No:** una verificación en esta spec que siempre pasa, que es código especulativo sin tabla que consultar.
- **Sí:** mismos textos de toasts y de nombre duplicado que la spec 02, como eligió el equipo. **No:** textos que digan "empresa cliente" en cada toast.
- **Sí:** 30 empresas cliente falsas, 2 inactivas, algunas con notas, para verificar paginación y notas con el seed.
- **Sí:** grants en la misma migración que la tabla, siguiendo el arreglo de la spec 02 ([database.md](../../docs/es/database.md)).

## Riesgos

| Riesgo | Mitigación |
|---|---|
| Mover los controles de lista rompe la lista de empresas internas | El paso 3 es un paso propio, verificado en el navegador y por un criterio de aceptación que repite las verificaciones de lista de la spec 02 |
| Sin grants, producción falla con `permission denied` (como en la spec 02) | Grants en la misma migración; un criterio de aceptación los verifica |
| Notas en blanco guardadas a veces como `''` y a veces como `null` | Zod convierte el blanco en `null` y el check de la base rechaza `''` |
| Se desactiva una empresa cliente mientras hay clientes que la usan | Aún no existen clientes; `04-clients` agrega la verificación de BR-12 antes de poder ligar clientes |

## Lo que **no** está en esta spec

- Clientes y la verificación de desactivación de BR-12.
- Notas en la lista o en la búsqueda.
- Borrado físico desde la app.
- Búsqueda que ignore acentos.
- Importación desde hoja de cálculo.

Cada una de esas, si llega, va en su propia spec.
