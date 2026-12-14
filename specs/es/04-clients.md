[English](../04-clients.md) · **Español**

# SPEC 04 — Clientes

> Traducción de `specs/04-clients.md`. Si difieren, manda la versión en inglés.

> **Status:** Implementado
> **Depende de:** SPEC 02, SPEC 03
> **Fecha:** 2026-12-11
> **Objetivo:** Permitir a los usuarios con sesión administrar clientes (crear, editar, buscar, filtrar, desactivar y reactivar) ligados a una empresa interna y, opcionalmente, a una empresa cliente, y bloquear la desactivación de una empresa que todavía tiene clientes activos.

## Por qué existe esta spec

Cierra la Etapa 1 ([roadmap](../../docs/es/roadmap.md)). Los clientes son las personas para las que son los saludos, y esta es la primera spec que liga dos catálogos: cada cliente tiene exactamente una empresa interna y como máximo una empresa cliente ([product-spec.md §6](../../docs/es/product-spec.md)). También es la spec que hace realidad [BR-12](../../docs/es/business-rules.md): las specs [02](02-internal-companies.md) y [03](03-client-companies.md) dejaron la comprobación fuera a propósito, porque no existía una tabla `clients` que consultar.

## Alcance

**Incluye:**

- Una migración que crea el enum `gender` y la tabla `clients` como en [database.md](../../docs/es/database.md), más:
  - checks de longitud en `full_name` (1–100), `email` (1–254), `phone` (1–20, solo dígitos, espacios, `+`, `-` y paréntesis), `notes` (1–500) y `birth_date` (1900-01-01 o posterior), para que nunca se guarden cadenas vacías;
  - una columna generada y almacenada `birth_month` (1–12) para filtrar por mes;
  - el trigger de `updated_at`, el primero del proyecto;
  - RLS activado, con políticas `select`, `insert`, `update` y `delete` para `authenticated` y ninguna para `anon`;
  - privilegios de tabla para `authenticated` y ninguno para `anon`, en la misma migración ([database.md, Row Level Security](../../docs/es/database.md#row-level-security)).
- Tipos de Supabase regenerados (`npm run db:types`).
- 40 clientes falsos en `supabase/seed.sql`.
- Funciones de dominio puras para fechas, en `src/lib/domain/`, con pruebas.
- La sección **Clientes** en `/clients`, con lista, página "nuevo" y página "editar". Campos: nombre completo, fecha de nacimiento, sexo, empresa interna (obligatoria), empresa cliente (opcional), correo electrónico, teléfono y notas.
- En la lista:
  - búsqueda solo por nombre completo (contiene, sin distinguir mayúsculas) en `?q=`;
  - filtros en la URL: estado **Activas / Inactivas / Todas** (`?status=`, por defecto **Activas**), mes de nacimiento (`?month=`, por defecto **Todos los meses**), empresa interna (`?internalCompany=`) y empresa cliente (`?clientCompany=`, con una opción para clientes sin empresa);
  - paginación en el servidor, 25 por página, en `?page=`;
  - orden por nombre completo; columnas nombre, fecha de nacimiento, empresa interna, empresa cliente y estado;
  - menú de acciones por fila: **Editar**, y **Desactivar** o **Reactivar**;
  - tabla en escritorio, tarjetas apiladas en teléfono;
  - estado vacío, estado "sin resultados" y skeleton de carga.
- Desactivación como borrado lógico ([BR-13](../../docs/es/business-rules.md)) con diálogo de confirmación; reactivación sin diálogo, bloqueada cuando una de las empresas del cliente está inactiva.
- **BR-12** en ambos catálogos de empresas: desactivar una empresa interna o cliente que tenga clientes activos se rechaza, con el número de clientes.
- Enlace "Clientes" en el menú lateral (escritorio y móvil).
- Actualización de los documentos globales (y sus copias en `docs/es/`) que esta spec cambia.

**Fuera de alcance (para specs futuras):**

- Fechas de nacimiento de clientes sin año, y la regla de la Etapa 5 para ellas. `birth_date` sigue siendo una fecha completa.
- Detección de duplicados (mismo nombre y fecha de nacimiento). Los duplicados se permiten.
- Una página de detalle de cliente de solo lectura. La página de edición muestra todos los datos.
- Buscar por correo, teléfono o notas, y mostrar notas o datos de contacto en la lista.
- Búsqueda que ignore acentos.
- Borrado físico desde la app. La política RLS `delete` existe, pero ninguna pantalla ni acción la usa.
- Saludos, plantillas y resúmenes que leen clientes (Etapas 2 a 6).
- Importación desde hoja de cálculo (Etapa 5).
- Mover un cliente a otra empresa de forma masiva.

## Modelo de datos

### Migración `supabase/migrations/<timestamp>_clients.sql`

El timestamp debe ser posterior a `20261211200000_client_companies.sql`.

```sql
create type gender as enum ('female','male','unspecified');

create table clients (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 1 and 100),
  email text check (email is null or char_length(email) between 1 and 254),
  phone text check (phone is null or phone ~ '^[0-9 +()-]{1,20}$'),
  birth_date date not null check (birth_date >= date '1900-01-01'),
  birth_month smallint generated always as (extract(month from birth_date)::smallint) stored,
  gender gender not null default 'unspecified',
  internal_company_id uuid not null references internal_companies(id),
  client_company_id uuid references client_companies(id),
  notes text check (notes is null or char_length(notes) between 1 and 500),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index clients_birthday_idx
  on clients ((extract(month from birth_date)), (extract(day from birth_date)));

create function set_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;
create trigger clients_set_updated_at before update on clients
  for each row execute function set_updated_at();

alter table clients enable row level security;
-- Políticas select, insert, update y delete
-- `to authenticated using (true) with check (true)`. Sin política para anon.

grant select, insert, update, delete on public.clients to authenticated;
revoke all on public.clients from anon;
```

Por qué se guarda `birth_month`: la lista filtra por mes, y PostgREST no puede filtrar directamente por `extract(...)`. Una columna generada almacenada mantiene la consulta como un `.eq()` simple. El índice por expresión se conserva para la Etapa 6, que necesita mes y día juntos.

Los valores vacíos se guardan como `null`, nunca como `''`. El correo, el teléfono y las notas en blanco se vuelven `null` en Zod, y los checks rechazan `''`.

Los clientes no son únicos: dos clientes pueden tener el mismo nombre y la misma fecha de nacimiento ([Decisiones](#decisiones)).

### Funciones de dominio

`src/lib/domain/` lo crea esta spec ([implementation-guidelines.md §3](../../docs/es/implementation-guidelines.md)). Ambos módulos son puros, salvo por el reloj, que se pasa como parámetro:

```ts
// src/lib/domain/mexico-date.ts
todayInMexico(now?: Date): string                       // "YYYY-MM-DD" en America/Mexico_City

// src/lib/domain/birth-date.ts
isValidBirthDate(value: string, today: string): boolean  // fecha de calendario real, 1900-01-01 <= value <= today
formatBirthDate(value: string): string                   // "YYYY-MM-DD" → "DD/MM/YYYY"
```

`isValidBirthDate` rechaza `2026-02-30` y `1993-02-29`, acepta `1992-02-29` y rechaza fechas posteriores a `today` ([BR-05](../../docs/es/business-rules.md) cubre el día en sí).

### Esquema del formulario

`src/app/(app)/clients/schema.ts`:

```ts
const clientSchema = z.object({
  fullName: z.string().trim().min(1).max(100),
  birthDate: z.string().refine((v) => isValidBirthDate(v, todayInMexico()), /* mensaje abajo */),
  gender: z.enum(["female", "male", "unspecified"]),
  internalCompanyId: z.uuid(),
  clientCompanyId: z.uuid().nullable(),                  // "" del formulario → null
  email: z.string().trim().max(254)
    .transform((v) => (v === "" ? null : v))
    .pipe(z.email().nullable()),
  phone: z.string().trim().max(20)
    .regex(/^[0-9 +()-]*$/)
    .transform((v) => (v === "" ? null : v)),
  notes: z.string().trim().max(500).transform((v) => (v === "" ? null : v)),
});
type ClientInput = z.infer<typeof clientSchema>;
```

Los mensajes están en [Texto de interfaz](#texto-de-interfaz-español).

La validación de las empresas ligadas está en la acción, no en el esquema: la empresa interna debe estar activa ("Elige una empresa interna activa."), y la empresa cliente, si se indica, debe estar activa ("Elige una empresa cliente activa.").

### Estado del formulario

Misma forma que los formularios de empresas:

```ts
type ClientFormState = {
  values: {                                  // valores tipados, se conservan tras un error
    fullName: string; birthDate: string; gender: Gender;
    internalCompanyId: string; clientCompanyId: string;
    email: string; phone: string; notes: string;
  };
  fieldErrors?: Partial<Record<keyof ClientFormState["values"], string>>;
  error?: string;                            // error general
  ok?: true;                                 // guardado: aviso y regreso a la lista
};
```

Desactivar y reactivar devuelven `ActionResult` (`src/lib/action-result.ts`). Una desactivación de empresa rechazada (BR-12) devuelve `ActionResult` con el mensaje de [Texto de interfaz](#texto-de-interfaz-español).

### Parámetros de lista

`src/lib/list-params.ts` gana una función pura más, probada en `list-params.test.ts`:

```ts
parseMonth(raw: string | string[] | undefined): number | undefined   // "1".."12" → número; cualquier otra cosa → undefined (todos los meses)
```

Los filtros de empresa (`internalCompany`, `clientCompany`) son UUID. Lo que no sea un UUID válido se ignora, igual que un estado desconocido.

### Acceso a datos

`src/lib/db/clients.ts` (solo servidor, cliente de sesión, tipado con `database.types.ts`):

```ts
listClients({ q, status, month, internalCompany, clientCompany, page }):
  Promise<{ rows: ClientRow[]; total: number; page: number }>
getClient(id): Promise<ClientRow | null>
insertClient(input): Promise<void>
updateClient(id, input): Promise<void>
setClientActive(id, active): Promise<void>
countActiveClients({ internalCompanyId } | { clientCompanyId }): Promise<number>
listSelectableCompanies(): Promise<{ internal: CompanyOption[]; client: CompanyOption[] }>  // solo activas
```

`ClientRow` es la fila de `clients` unida con los dos nombres de empresa, tomada de `database.types.ts`. La búsqueda, el filtro de estado, el ajuste de página y los comodines escapados funcionan como en la spec 02. `month` filtra por `birth_month`.

### BR-12 en los catálogos de empresas

`src/app/(app)/internal-companies/actions.ts` y `src/app/(app)/client-companies/actions.ts` cambian solo `deactivate…`: antes de desactivar, llaman a `countActiveClients` y rechazan cuando el conteo es mayor que cero. La reactivación y lo demás no cambian.

### Seed

`supabase/seed.sql` agrega solo datos falsos: 40 clientes llamados "Cliente de prueba 01" a "Cliente de prueba 40".

- El cliente `i` nace el día 15 del mes `((i − 1) mod 12) + 1`, en el año `1975 + i`. Excepción: el cliente 14 nace el `1992-02-29` (no el `1989-02-15`), para que febrero tenga un cumpleaños en día bisiesto.
- El cliente `i` pertenece a "Empresa interna 01" cuando `i` es impar y a "Empresa interna 02" cuando `i` es par.
- El cliente `i` no tiene empresa cliente cuando `i` es múltiplo de 3. Si no, pertenece a "Empresa cliente 01" cuando `i` es impar y a "Empresa cliente 02" cuando `i` es par.
- El sexo rota entre `female`, `male` y `unspecified` según `i`.
- Los clientes 39 y 40 están inactivos, así que 38 están activos.
- El correo y el teléfono están puestos en todos los clientes; las notas están puestas en los clientes 05, 10, 15, 20, 25, 30, 35 y 40 con "Nota de prueba.", y son `null` en los demás.

### Texto de interfaz (español)

| Dónde | Texto |
|---|---|
| Títulos de menú y página | "Clientes", "Nuevo cliente", "Editar cliente" |
| Lista | Como en la spec 02: "Agregar", "Buscar por nombre", "Buscar", "Activas", "Inactivas", "Todas", "Activo", "Inactivo" |
| Filtros | Etiquetas "Mes de nacimiento", "Empresa interna", "Empresa cliente"; opciones "Todos los meses", "Todas las empresas", "Sin empresa cliente"; botón "Filtrar" |
| Meses | "Enero" a "Diciembre" |
| Columnas | "Nombre", "Fecha de nacimiento", "Empresa interna", "Empresa cliente", "Estado" |
| Acciones por fila | "Editar", "Desactivar", "Reactivar" |
| Paginación | "Anterior", "Siguiente", "Página N de M" |
| Estado vacío | "No hay clientes." + "Agregar cliente" |
| Sin resultados | "No hay resultados para «q»." |
| Etiquetas del formulario | "Nombre completo", "Fecha de nacimiento", "Sexo" (opciones "Femenino", "Masculino", "Sin especificar"), "Empresa interna", "Empresa cliente" (opción "Ninguna"), "Correo electrónico", "Teléfono", "Notas"; botones "Guardar", "Cancelar" |
| Validación | "Escribe el nombre completo." · "El nombre no puede pasar de 100 caracteres." · "Escribe la fecha de nacimiento." · "La fecha de nacimiento no es válida." · "La fecha de nacimiento no puede ser posterior a hoy." · "La fecha de nacimiento debe ser de 1900 o después." · "Elige la empresa interna." · "Elige una empresa interna activa." · "Elige una empresa cliente activa." · "El correo electrónico no es válido." · "El teléfono solo puede tener números, espacios, +, - y paréntesis." · "Las notas no pueden pasar de 500 caracteres." |
| Reactivación bloqueada | "No se puede reactivar: la empresa interna «Name» está inactiva. Reactívala primero." (igual para la empresa cliente, con "empresa cliente") |
| Diálogo de desactivar | Título "¿Desactivar «Name»?"; texto "Dejará de aparecer en la lista de activos. Puedes reactivarlo después."; botones "Cancelar", "Desactivar" |
| Rechazo de BR-12 (empresas) | "No se puede desactivar: tiene N clientes activos. Reasígnalos primero." (singular para N = 1: "tiene 1 cliente activo") |
| Avisos | "Cliente guardado.", "Cliente desactivado.", "Cliente reactivado." |

### Estructura resultante

```
supabase/
  migrations/<timestamp>_clients.sql
  seed.sql                           + clientes falsos
src/
  app/(app)/
    layout.tsx                       + enlace "Clientes" en el menú
    internal-companies/actions.ts    + comprobación BR-12 en desactivar
    client-companies/actions.ts      + comprobación BR-12 en desactivar
    clients/
      page.tsx, loading.tsx, actions.ts, schema.ts, schema.test.ts
      new/page.tsx
      [id]/edit/page.tsx
      _components/
        client-filters.tsx           formulario GET: mes, empresa interna, empresa cliente
        client-form.tsx
        client-row-actions.tsx
  components/
    search-box.tsx, status-filter.tsx, pagination-links.tsx   + prop opcional `keep`
    ui/                              + select (si no existe), label, input
  lib/
    list-params.ts                   + parseMonth
    list-params.test.ts              + casos de parseMonth
    domain/
      mexico-date.ts, mexico-date.test.ts
      birth-date.ts, birth-date.test.ts
    db/
      database.types.ts              regenerado
      clients.ts
```

## Plan de implementación

1. **Migración.** Crear `supabase/migrations/<timestamp>_clients.sql` con el enum, la tabla, los checks, la columna `birth_month` almacenada, el índice por expresión, el trigger de `updated_at`, RLS, las cuatro políticas y los grants ([Modelo de datos](#modelo-de-datos)). Comprobación: `npm run db:reset` la aplica; un `select` REST solo con la clave anon no devuelve filas; insertar `email = ''`, `phone = 'abc'` o `notes = ''` falla; `birth_month` es 2 para un cliente nacido el `1992-02-29`.
2. **Seed y tipos generados.** Agregar los 40 clientes falsos a `supabase/seed.sql` y correr `npm run db:types`. Comprobación: `npm run db:reset` carga 40 clientes (38 activos, 8 con notas), y `npm run typecheck` pasa.
3. **Funciones de dominio.** Crear `src/lib/domain/mexico-date.ts`, `birth-date.ts` y sus pruebas. Las pruebas cubren:
   - un instante de 2026-12-12 03:00 UTC da "2026-12-11" en México;
   - `isValidBirthDate`: una fecha válida, `2026-02-30`, `1993-02-29`, `1992-02-29`, `1899-12-31`, `1900-01-01`, hoy y mañana;
   - `formatBirthDate("1990-01-02")` da "02/01/1990".

   Comprobación: `npm test` pasa.
4. **Parámetros de lista.** Agregar `parseMonth` a `src/lib/list-params.ts` y sus pruebas: ausente, `""`, `"0"`, `"13"`, `"abc"` y valores repetidos dan `undefined`; `"1"` y `"12"` dan 1 y 12. Comprobación: `npm test` pasa.
5. **Controles de lista compartidos.** Agregar una prop opcional `keep?: Record<string, string>` a `SearchBox`, `StatusFilterLinks` y `PaginationLinks`. Contiene los otros parámetros de URL que se conservan, como campos ocultos en el formulario de búsqueda y como parámetros de consulta en los enlaces. Sin la prop, su comportamiento no cambia. Comprobación: `npm run typecheck` y `npm run build` pasan, y la lista de empresas internas sigue buscando, filtrando y paginando como en la spec 02.
6. **Acceso a datos.** Crear `src/lib/db/clients.ts` con las funciones de [Modelo de datos](#modelo-de-datos), incluido el filtro por mes sobre `birth_month`, la unión con los nombres de empresa, las opciones de empresas activas y `countActiveClients`. Comprobación: `npm run typecheck` y `npm run build` pasan.
7. **Página de lista.** Crear `/clients` (`page.tsx`, `loading.tsx`) con los controles compartidos, `client-filters.tsx`, el diseño de tabla/tarjetas, los estados vacío y sin resultados, y el enlace "Clientes" en el menú. Comprobación: con el seed, la lista muestra la página 1 de 2; la búsqueda, el filtro de estado y el filtro de mes funcionan y quedan en la URL; el enlace del menú abre la página.
8. **Crear y editar.**
   - Crear `schema.ts` y `schema.test.ts`. Las pruebas cubren `clientSchema` con: recorte del nombre; nombre vacío; nombre de 101 caracteres; fecha de nacimiento inválida y una futura; correo, teléfono y notas en blanco que se vuelven `null`; correo inválido; teléfono con letras; notas de 500 caracteres aceptadas y 501 rechazadas.
   - Crear `actions.ts` con `createClient` y `updateClient`. Cada una llama a `requireUser()`, valida con Zod (y el id con `z.uuid()`), comprueba que las empresas elegidas están activas, y llama a `revalidatePath`.
   - Crear las páginas "nuevo" y "editar", y `client-form.tsx`. Editar muestra `notFound()` para un id desconocido o inválido.

   Comprobación: en el navegador, crear un cliente con y sin empresa cliente, editarlo, borrar su correo y sus notas, y probar un correo inválido y una fecha futura; `npm test` pasa.
9. **Desactivar y reactivar.**
   - Agregar `deactivateClient` y `reactivateClient` a `actions.ts`. La reactivación comprueba ambas empresas y se rechaza si una está inactiva.
   - Crear `client-row-actions.tsx` con el diálogo de desactivar y los avisos.

   Comprobación: en el navegador, desactivar un cliente (el diálogo lo nombra; "Cancelar" no cambia nada), reactivarlo, y reactivar un cliente cuya empresa interna está inactiva y ver el rechazo.
10. **BR-12 en los catálogos de empresas.** Agregar la comprobación de clientes activos a `deactivate…` en `internal-companies/actions.ts` y `client-companies/actions.ts`, y mostrar el texto de rechazo en sus acciones por fila. Comprobación: en el navegador, desactivar una empresa interna con clientes activos muestra el rechazo con el número correcto, y lo mismo para una empresa cliente; desactivar una empresa sin clientes activos sigue funcionando.
11. **Documentación.** Actualizar cada documento de abajo y su copia en `docs/es/`, subiendo la versión y agregando una línea en "Cambios":
    - `docs/database.md`: la tabla `clients`, sus checks, la columna `birth_month` almacenada, el trigger de `updated_at`, sus políticas RLS y grants.
    - `docs/architecture.md` §3: `(app)/clients/`, `db/clients.ts`, `src/lib/domain/`.
    - `docs/ui-ux.md` §3: los filtros de la lista de clientes (mes, empresa interna, empresa cliente, estado) y los rechazos de BR-12.
    - `docs/roadmap.md`: el estado de `04-clients`, y la Etapa 1 marcada como terminada cuando sus criterios de aceptación pasan en producción.

    Comprobación: `npm run format:check` pasa y las copias en español coinciden con las inglesas.

## Criterios de aceptación

- [x] `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` pasan localmente, y el workflow de CI pasa en el pull request.
- [x] `npm run db:reset` aplica la migración y el seed sin errores; `clients` tiene 40 filas, 38 activas y 8 con notas.
- [x] RLS está activado en `clients`; una petición solo con la clave anon no lee filas y no puede insertar.
- [x] `authenticated` tiene privilegios `select`, `insert`, `update` y `delete` en `clients`; `anon` no tiene ninguno.
- [x] La base de datos rechaza correo, teléfono y notas como cadena vacía, un teléfono con letras, y una fecha de nacimiento anterior a 1900-01-01.
- [x] `birth_month` está almacenada y es igual al mes de `birth_date`; el cliente nacido el `1992-02-29` tiene `birth_month` 2.
- [x] Actualizar un cliente cambia `updated_at`.
- [x] `src/lib/db/clients.ts` usa tipos de fila del `database.types.ts` regenerado (ningún tipo de fila escrito a mano).
- [x] La lista muestra solo clientes activos por defecto, ordenados por nombre completo, con las columnas "Nombre", "Fecha de nacimiento", "Empresa interna", "Empresa cliente" y "Estado".
- [x] Con el seed, la lista muestra 25 filas en la página 1 y 13 en la página 2, con "Página 1 de 2". `?page=99` muestra la última página y `?page=abc` muestra la página 1.
- [x] Buscar "prueba 1" con "Todas" muestra exactamente "Cliente de prueba 10" a "Cliente de prueba 19", y `q`, `status`, `month`, `internalCompany`, `clientCompany` y `page` están en la URL.
- [x] Con "Mes de nacimiento" en "Diciembre" y "Todas", la lista muestra exactamente "Cliente de prueba 12", "24" y "36".
- [x] "Empresa cliente" en "Sin empresa cliente" muestra solo clientes cuyo `client_company_id` es null (clientes 03, 06, 09, … los múltiplos de 3).
- [x] Una búsqueda sin coincidencias muestra "No hay resultados para «q»."; sin clientes en absoluto, la lista muestra el estado vacío con "Agregar cliente".
- [x] Crear un cliente con nombre, fecha de nacimiento, empresa interna y sin campos opcionales muestra "Cliente guardado." y guarda `email`, `phone`, `notes` y `client_company_id` como `null`.
- [x] Un nombre de 101 caracteres muestra "El nombre no puede pasar de 100 caracteres."; un nombre vacío muestra "Escribe el nombre completo."; en ambos casos los valores escritos se conservan.
- [x] Una fecha de nacimiento futura muestra "La fecha de nacimiento no puede ser posterior a hoy."; `2026-02-30` muestra "La fecha de nacimiento no es válida."; una fecha anterior a 1900 muestra "La fecha de nacimiento debe ser de 1900 o después."
- [x] Un correo sin `@` muestra "El correo electrónico no es válido."; un teléfono con letras muestra el mensaje de teléfono; notas de 501 caracteres muestran "Las notas no pueden pasar de 500 caracteres."
- [x] Elegir una empresa interna inactiva (por ejemplo, con un envío de formulario falsificado) muestra "Elige una empresa interna activa." y no se guarda nada.
- [x] Los selectores de empresa interna y empresa cliente solo muestran empresas activas.
- [x] Editar un cliente muestra sus valores actuales; borrar el correo, el teléfono y las notas guarda `null`. `/clients/<uuid-desconocido>/edit` y `/clients/abc/edit` muestran la página de no encontrado.
- [x] "Desactivar" abre un diálogo que nombra al cliente. Confirmar pone `active = false`, muestra "Cliente desactivado." y la fila sale de la lista "Activas"; "Cancelar" no cambia nada.
- [x] "Reactivar" en un cliente inactivo con ambas empresas activas pone `active = true` y muestra "Cliente reactivado."
- [x] "Reactivar" en un cliente inactivo cuya empresa interna está inactiva muestra "No se puede reactivar: la empresa interna «Name» está inactiva. Reactívala primero." y no cambia nada; lo mismo vale para una empresa cliente inactiva.
- [x] Desactivar una empresa interna con clientes activos se rechaza con "No se puede desactivar: tiene N clientes activos. Reasígnalos primero.", donde N es el conteo exacto; la empresa sigue activa.
- [x] Desactivar una empresa cliente con clientes activos se rechaza de la misma forma.
- [x] Desactivar una empresa cuyos clientes están todos inactivos, o que no tiene clientes, funciona como en la spec 02 y la spec 03.
- [x] La lista de empresas internas sigue cumpliendo los criterios de búsqueda, filtro y paginación de la spec 02, y la de empresas cliente los de la spec 03.
- [x] El menú lateral (escritorio y móvil) tiene un enlace "Clientes" que abre `/clients`.
- [x] En una pantalla de ancho de teléfono, la lista muestra tarjetas apiladas y el formulario no tiene desplazamiento horizontal.
- [x] Cada Server Action comprueba la sesión y valida la entrada con Zod en el servidor.
- [x] `npm test` cubre `clientSchema`, `parseMonth`, `isValidBirthDate`, `formatBirthDate` y `todayInMexico` con los casos de los pasos 3, 4 y 8.
- [x] Cada módulo creado o cambiado tiene un encabezado TSDoc, y cada función, componente, acción, tipo, esquema y función de dominio exportados tiene un comentario TSDoc (se excluyen `src/components/ui/` vendorizado y `database.types.ts` generado).
- [x] `docs/database.md`, `docs/architecture.md`, `docs/ui-ux.md`, `docs/roadmap.md` y sus copias en `docs/es/` están actualizados.

## Decisiones

- **Sí:** la fecha de nacimiento es una fecha completa (día, mes y año), obligatoria. **No:** fechas de nacimiento sin año, que requieren un cambio de esquema o un año de relleno; eso es una decisión de la Etapa 5 ([product-spec.md §7](../../docs/es/product-spec.md)). BR-04 y BR-05 necesitan el año.
- **Sí:** correo opcional y validado cuando existe (Zod `z.email()`), guardado tal como se escribió tras recortar espacios. **No:** correo obligatorio, que la hoja de cálculo podría no tener; **No:** pasarlo a minúsculas, porque cambia lo que escribió el usuario.
- **Sí:** teléfono opcional, hasta 20 caracteres, dígitos, `+ - ( )` y espacios, guardado sin formato. **No:** exactamente 10 dígitos, que rechaza números válidos con código de país. **No:** texto libre, que permite datos inconsistentes.
- **Sí:** nombres y fechas de nacimiento duplicados permitidos, sin comprobación. **No:** bloquearlos, lo que rechazaría dos personas reales con el mismo nombre. La detección de duplicados puede llegar después como advertencia.
- **Sí:** los filtros de la lista son empresa interna, empresa cliente, mes de nacimiento y estado, con estado por defecto Activas, como en el producto y la spec 02. **No:** filtros por correo o teléfono.
- **Sí:** búsqueda solo por nombre completo, como en las specs 02 y 03. **No:** buscar por correo, teléfono o notas, que agrega campos a la búsqueda por poco valor.
- **Sí:** los selectores del formulario solo listan empresas activas, para que un cliente no se asigne por error a una empresa desactivada. **No:** mostrar empresas inactivas con una marca, que invita a ese error.
- **Sí:** reactivar un cliente se rechaza cuando una de sus empresas está inactiva, con un mensaje para reactivar primero la empresa. **No:** reactivar el cliente en silencio, lo que dejaría un cliente activo apuntando a una empresa inactiva. *(Decisión mía; el producto no la cubre.)*
- **Sí:** BR-12 rechaza la desactivación con un conteo, "tiene N clientes activos". **No:** un mensaje genérico, que no dice qué corregir. **No:** una lista de los clientes en el mensaje, que haría un texto largo.
- **Sí:** BR-12 se comprueba en las acciones con una consulta de conteo, como lo planeó la spec 03. **No:** un trigger de base de datos, que ocultaría el motivo al usuario.
- **Sí:** notas de hasta 500 caracteres, como en empresas cliente, sin página de detalle; la página de edición muestra todo. **No:** 2000 caracteres o una página de solo lectura, que agregan trabajo sin un caso de uso todavía.
- **Sí:** `birth_month` como columna generada almacenada, para que el filtro de mes sea un `.eq()` simple por PostgREST. **No:** una función de Postgres llamada con `rpc`, que agrega una segunda ruta de consulta que mantener. **No:** filtrar en JavaScript, que rompe la paginación y los conteos.
- **Sí:** `updated_at` lo mantiene un trigger, como dice [database.md](../../docs/es/database.md#reglas). Es la primera tabla que lo usa.
- **Sí:** los controles de lista compartidos reciben una prop opcional `keep`, para que los nuevos filtros sobrevivan a una búsqueda o a un cambio de página. **No:** un segundo juego de controles para clientes, que sería la tercera copia ([decisión de la spec 03](03-client-companies.md)).
- **Sí:** `src/lib/domain/` se crea ahora, para la lógica pura de fechas, con pruebas ([implementation-guidelines.md §3](../../docs/es/implementation-guidelines.md)). **No:** poner la lógica de fechas en el formulario o la acción, que no se puede probar sin base de datos.
- **Sí:** el límite inferior de fechas de nacimiento es 1900-01-01, aplicado en la base de datos y en Zod. **No:** un límite de 1920 o ninguno. *(Mi elección; es un límite plausible para un sistema de cumpleaños y fácil de cambiar en una migración y una función.)*
- **Sí:** opciones de sexo "Femenino", "Masculino", "Sin especificar", por defecto "Sin especificar", como en el producto y la base de datos. **No:** otras opciones.
- **Sí:** el seed usa nombres falsos "Cliente de prueba NN" y correos y teléfonos falsos. **No:** datos reales de clientes, que las guías de implementación prohíben.

## Riesgos

| Riesgo | Mitigación |
|---|---|
| Una empresa se desactiva mientras se crea un cliente para ella (carrera) | La comprobación corre en la acción justo antes de la actualización. La ventana es pequeña; la base de datos no tiene una restricción aquí, así que un caso raro podría colarse. Aceptado por ahora; un trigger de base de datos puede cerrarlo después si hace falta |
| La base de datos rechaza la columna generada `birth_month` si `extract` sobre `date` no es inmutable | El paso 1 corre `npm run db:reset` primero; si falla, la alternativa es un índice por expresión más un RPC, y esta spec se revisa antes de continuar |
| Un envío de formulario falsificado selecciona una empresa inactiva | La acción comprueba que la empresa está activa, no solo el formulario |
| Las reglas de teléfono y correo difieren entre Zod y la base de datos | Los checks de la base de datos usan la misma expresión regular que Zod; la prueba de teléfono del paso 8 corre ambos |
| Mover los controles compartidos rompe las listas de empresas | El paso 5 es un paso propio, con las comprobaciones de las specs 02 y 03 en los criterios de aceptación |
| Faltan grants y producción falla con `permission denied` (como en la spec 02) | Grants en la misma migración; un criterio de aceptación los comprueba |

## Lo que **no** está en esta spec

- Fechas de nacimiento sin año.
- Detección de duplicados.
- Una página de detalle de cliente.
- Buscar por correo, teléfono o notas.
- Borrado físico desde la app.
- Saludos, plantillas y resúmenes.
- Importación desde hoja de cálculo.

Cada una de esas, si llega, va en su propia spec.
