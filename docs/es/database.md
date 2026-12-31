[English](../database.md) · **Español**

# InnovaBirthday: Base de datos (v0.16)

> Traducción de `database.md` v0.16. Si difieren, manda la versión en inglés.

Deriva de [product-spec.md](product-spec.md) v0.13. Antes de la v0.5 era la sección 2 del plan técnico (`plan-tecnico.md` v0.4). Este documento describe el esquema objetivo; el esquema real se crea paso a paso con migraciones en las specs que lo necesitan.

**Cambios v0.16:** la [spec 12](../../specs/es/12-holidays.md) da a la tabla `holidays` sus restricciones sobre `date` y `name`, sus políticas y privilegios, y la carga de los feriados oficiales. La migración `20261230120000_holidays.sql` la crea con los feriados oficiales de 2027.

**Cambios v0.15:** la [spec 10](../../specs/es/10-summaries.md) agrega `period_start` a `email_log`, su restricción y el índice único `email_log_summary_uniq` (migración `20261229120000_email_log_summaries.sql`). `service_role` puede leer `clients`, `internal_companies`, `client_companies` y `templates`, para la tarea programada.

**Cambios v0.14:** la [spec 09](../../specs/es/09-manual-send.md) crea `email_log` y `settings` (migración `20261224120000_email_log_settings.sql`). Las dos tienen RLS y privilegios explícitos: `authenticated` no puede escribir el historial de envíos, y `anon` no tiene acceso. Al eliminar un cliente se elimina también su historial de envíos. Se cierran las dos preguntas abiertas de la Etapa 3.

**Cambios v0.13:** sin cambios de esquema por la [spec 08](../../specs/es/08-birthdays-screen.md): la pantalla Cumpleaños lee la columna `birth_month` existente de `clients` y la tabla `templates`. La pregunta abierta sobre los envíos manuales ahora nombra `09-manual-send`.

**Cambios v0.12:** la tabla `templates` recibe su columna `config` con la [spec 07](../../specs/es/07-greeting-images.md) (migración `20261223120000_template_config.sql`): un objeto JSON con los ajustes de texto del nombre y del cumpleaños, nulo hasta que se guardan los textos ([BR-15](business-rules.md#br-15-textos-de-la-felicitación)). Las políticas y privilegios de la tabla ya la cubren.

**Cambios v0.11:** la tabla `templates` pasa a ser real con la [spec 06](../../specs/es/06-templates.md) (migración `20261222120000_templates.sql`): sin `width`, `height` ni `config` por ahora (`config` llega con la spec 07), y con una verificación de `name`, un `background_path` único, `created_at`, RLS y grants. El bucket privado de Storage `template-backgrounds` y sus políticas llegan en la misma migración, junto con las funciones `create_template` y `activate_template`. `delete_internal_company` también elimina plantillas y devuelve las rutas de sus fondos (migración `20261222120100_company_deletion_templates.sql`).

**Cambios v0.10:** dos funciones, `delete_internal_company` y `delete_client_company` (migración `20261221120000_company_deletion.sql`, [spec 05](../../specs/es/05-physical-deletion.md)), eliminan una empresa y sus clientes en una transacción. Son `security invoker` y solo `authenticated` puede ejecutarlas. No hay cambios de tablas ni columnas; las llaves foráneas de `clients` siguen bloqueando un `delete` directo de una empresa con clientes.

**Cambios v0.9:** `clients` ([spec 04](../../specs/es/04-clients.md)) tiene verificaciones de longitud en `full_name` (1 a 100), `email` (1 a 254), `phone` (dígitos, espacios y `+ - ( )`, 1 a 20) y `notes` (1 a 500); `birth_date` desde 1900-01-01; una columna generada y almacenada `birth_month` para el filtro por mes; el trigger de `updated_at` (la primera tabla que lo usa); RLS y grants de tabla; 40 clientes falsos en el seed.

**Cambios v0.8:** `client_companies` tiene una verificación de longitud en `name` (1 a 100) y en `notes` (1 a 500; un valor vacío se guarda como `null`), un índice único sobre `name` que no distingue mayúsculas, políticas RLS y grants de tabla ([spec 03](../../specs/es/03-client-companies.md)).

**Cambios v0.7:** los privilegios de tabla se documentan junto al RLS: cada migración que crea una tabla concede acceso a `authenticated` explícitamente, porque producción no lo concede por defecto (corrección de la spec 02).

**Cambios v0.6:** `internal_companies` tiene una verificación de longitud y un índice único sobre `name` que no distingue mayúsculas, y sus políticas RLS quedan listadas ([spec 02](../../specs/es/02-internal-companies.md)).

**Cambios v0.5:** `target_date` es la fecha cubierta con su propio año (antes decía "en el año en curso"); el índice de `clients` usa una sintaxis de expresión válida; la unicidad de plantillas aplica solo a las activas; preguntas abiertas sobre reenvíos manuales y fechas de nacimiento sin año.

## Diagrama de entidades
```mermaid
erDiagram
  internal_companies ||--o{ clients : "has"
  client_companies |o--o{ clients : "groups"
  internal_companies ||--o{ templates : "owns"
  clients ||--o{ email_log : "greeted in"
  internal_companies {
    uuid id PK
    text name
    boolean active
  }
  client_companies {
    uuid id PK
    text name
    text notes
    boolean active
  }
  clients {
    uuid id PK
    text full_name
    date birth_date
    gender gender
    uuid internal_company_id FK
    uuid client_company_id FK
    boolean active
  }
  templates {
    uuid id PK
    uuid internal_company_id FK
    text name
    audience audience
    text background_path
    boolean active
    jsonb config
  }
  holidays {
    date date PK
    text name
    holiday_kind kind
  }
  email_log {
    uuid id PK
    email_type type
    uuid client_id FK
    date target_date
    date period_start
    send_status status
  }
  settings {
    int id PK
    text notify_email
  }
```

## Esquema
```sql
create type gender as enum ('female','male','unspecified');
create type audience as enum ('female','male','universal');
create type email_type as enum ('manual','daily','weekly','monthly');
create type send_status as enum ('sent','failed');
create type holiday_kind as enum ('official','company');

create table internal_companies (          -- empresas propias
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index internal_companies_name_uniq
  on internal_companies (lower(name));      -- sin distinguir mayúsculas; cuenta las filas inactivas

create table client_companies (            -- empresas de los clientes
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  notes text check (notes is null or char_length(notes) between 1 and 500),  -- vacío se guarda como null
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index client_companies_name_uniq
  on client_companies (lower(name));        -- sin distinguir mayúsculas; cuenta las filas inactivas

create table clients (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 1 and 100),
  email text check (email is null or char_length(email) between 1 and 254),
  phone text check (phone is null or phone ~ '^[0-9 +()-]{1,20}$'),
  birth_date date not null check (birth_date >= date '1900-01-01'),   -- ver pregunta abierta sobre filas sin año
  birth_month smallint generated always as (extract(month from birth_date)::smallint) stored,
  gender gender not null default 'unspecified',
  internal_company_id uuid not null references internal_companies(id),
  client_company_id uuid references client_companies(id),   -- opcional
  notes text check (notes is null or char_length(notes) between 1 and 500),  -- vacío se guarda como null
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index clients_birthday_idx
  on clients ((extract(month from birth_date)), (extract(day from birth_date)));

-- Mantiene updated_at al día. La primera tabla del proyecto que lo usa.
create function set_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;
create trigger clients_set_updated_at before update on clients
  for each row execute function set_updated_at();

create table templates (
  id uuid primary key default gen_random_uuid(),
  internal_company_id uuid not null references internal_companies(id),
  name text not null check (char_length(name) between 1 and 100),
  audience audience not null,
  background_path text not null unique,    -- nombre del objeto en el bucket template-backgrounds
  active boolean not null default true,
  created_at timestamptz not null default now(),
  config jsonb check (config is null or jsonb_typeof(config) = 'object')  -- ajustes de texto de la felicitación (SPEC 07); nulo hasta guardar los textos
);
create unique index templates_active_uniq
  on templates (internal_company_id, audience) where active;

create table holidays (                    -- calendario de feriados (editable)
  date date primary key check (date between date '2000-01-01' and date '2100-12-31'),
  name text not null check (char_length(name) between 1 and 100),
  kind holiday_kind not null default 'company',
  created_at timestamptz not null default now()
);

create table email_log (
  id uuid primary key default gen_random_uuid(),
  type email_type not null,
  client_id uuid references clients(id) on delete cascade,  -- manual y daily; borrar un cliente borra su historial
  target_date date,                        -- manual y daily: fecha de cumpleaños cubierta, con su propio año (BR-04)
  period_start date,                       -- weekly (lunes) y monthly (día 1); spec 10
  recipient text not null,
  status send_status not null,
  provider_id text,                        -- id del mensaje en Resend
  error text,
  sent_at timestamptz not null default now(),
  check (type not in ('manual','daily') or (client_id is not null and target_date is not null)),
  constraint email_log_period_check
    check (type not in ('weekly','monthly') or period_start is not null)  -- spec 10
);

create table settings (                    -- una sola fila; sin fila significa "todavía no hay destinatario"
  id int primary key default 1 check (id = 1),
  notify_email text not null check (char_length(notify_email) between 3 and 254),
  updated_at timestamptz not null default now()
);
```

## Idempotencia
```sql
create unique index email_log_summary_uniq   -- spec 10
  on email_log (type, period_start) where type in ('weekly','monthly') and status = 'sent';
create unique index email_log_daily_uniq     -- Etapa 6, todavía no existe
  on email_log (client_id, target_date) where type = 'daily' and status = 'sent';
```
- Un resumen tiene como máximo una fila exitosa por tipo y periodo. Los intentos fallidos no se limitan, así que cada uno conserva su fila. La app también lo revisa antes de enviar, y Resend recibe una clave de idempotencia ([emails.md](emails.md#e3-resumen-semanal)).
- La ejecución diaria también revisa, antes de enviar, si ya hay un envío `manual` exitoso ([BR-07](business-rules.md#br-07-sin-envíos-dobles)).
- Los envíos manuales no tienen índice único: un reenvío después de un envío exitoso se permite cuando el usuario lo confirma ([BR-07](business-rules.md#br-07-sin-envíos-dobles), [spec 09](../../specs/es/09-manual-send.md)). La idempotencia de un envío manual es la clave de Resend, no la de la base de datos ([emails.md](emails.md#e1-felicitación-manual)).
- Aunque el correo diario es uno por ejecución, `email_log` tiene una fila por cliente cubierto, para evitar duplicados y mostrar el historial por cliente.

## Reglas
- Un cliente tiene una empresa interna (obligatoria) y, opcionalmente, una empresa cliente.
- Las plantillas pertenecen a la empresa interna, no a la empresa cliente.
- Día hábil = lunes a viernes cuya fecha no está en `holidays`, de cualquier tipo ([BR-01](business-rules.md#br-01-día-hábil)).
- Una empresa con clientes activos no se puede desactivar sin reasignarlos ([BR-12](business-rules.md#br-12-desactivación-de-empresas)). Las acciones de desactivar cuentan los clientes activos y rechazan con ese conteo (spec 04); la base de datos no lo bloquea, así que el usuario recibe el motivo. Eliminar no se bloquea con esta regla (ver [Eliminación de empresas](#eliminación-de-empresas-spec-05)).
- `updated_at` se mantiene con un trigger.

## Plantillas (spec 06)
- `templates` tiene como máximo una fila activa por empresa y audiencia, con el índice único parcial `templates_active_uniq` ([BR-14](business-rules.md#br-14-una-plantilla-activa-por-empresa-y-audiencia)). Las filas inactivas no tienen límite.
- `create_template(p_internal_company_id, p_name, p_audience, p_background_path, p_replace_id default null)` inserta una plantilla activa. Con `p_replace_id`, primero desactiva esa plantilla, pero solo si tiene la misma empresa y audiencia.
- `activate_template(p_id, p_replace_id default null)` activa una plantilla existente con la misma regla, y devuelve `false` cuando `p_id` no existe.
- Ambas son `security invoker` con `search_path = ''`. El permiso de ejecución se quita de `public` y `anon` y se concede solo a `authenticated`. Una segunda plantilla activa sin `p_replace_id` falla con el error `23505`, y nada cambia.
- El bucket de fondos es privado, solo admite PNG y JPG, y tiene un límite de 4 MB (`file_size_limit 4194304`).

## Registro de envíos y ajustes (spec 09)
- `email_log` tiene una fila por cada intento de envío, exitoso o fallido. `type` es `email_type` (`manual`, `daily`, `weekly`, `monthly`) y `status` es `send_status` (`sent`, `failed`). `provider_id` es el id del mensaje en Resend, y `error` es el `name: message` de Resend. Solo `insertEmailLog` escribe en la tabla, con la clave de servicio.
- `settings` es una sola fila (`id = 1`). Sin fila no hay destinatario todavía, y la página de la felicitación pide configurarlo en Ajustes.
- Privilegios: `authenticated` lee `email_log`, y lee, inserta y actualiza `settings`; no tiene `delete` sobre `settings` y no puede escribir el historial. `service_role` lee e inserta en `email_log` y lee `settings`. `anon` no tiene nada. La migración primero quita todos los privilegios a los tres roles, porque los valores por defecto de Supabase incluyen `TRUNCATE`, que salta RLS y podría vaciar el historial.
- La tarea programada no tiene sesión de usuario, así que lee con `service_role`. La migración de la [spec 10](../../specs/es/10-summaries.md) le concede `select` en `clients`, `internal_companies`, `client_companies` y `templates`. No quita nada: donde Supabase da más privilegios a ese rol por defecto, como en la base local, los conserva.
- Las filas semanales y mensuales tienen `period_start`, y no tienen cliente ni fecha objetivo.
- Políticas: `email_log_select` para `authenticated`, y `settings_select`, `settings_insert` y `settings_update` para `authenticated`. `email_log` no tiene política de insertar, actualizar ni borrar.
- Al eliminar un cliente, con un `delete` directo o con las funciones de [Eliminación de empresas](#eliminación-de-empresas-spec-05), sus filas de `email_log` se borran en cascada.
- La clave de idempotencia de un envío manual no se guarda en la base de datos: la app la envía a Resend (`manual/<clientId>/<targetDate>/<sentCount>/<sha256>`), que la conserva 24 horas.

## Feriados (spec 12)
- `holidays` tiene una fila por fecha, así que una fecha tiene como máximo un feriado ([BR-02](business-rules.md#br-02-feriados)). Un rango de fechas se guarda como una fila por día. `kind` es `official` o `company`.
- Políticas: `holidays_select`, `holidays_insert`, `holidays_update` y `holidays_delete`, todas para `authenticated`. Privilegios: `select`, `insert`, `update` y `delete` para `authenticated`; `anon` no tiene ninguno.
- La migración `20261230120000_holidays.sql` inserta los siete feriados oficiales de 2027. `supabase/seed.sql` agrega dos feriados de la empresa de 2027 (Viernes Santo y Día de Muertos).
- Los feriados oficiales de los demás años no están en una migración. `insertHolidays` los carga con el botón "Cargar feriados oficiales", con la sesión del usuario, como un upsert con `ignoreDuplicates` sobre `date`: una fecha que ya tiene feriado conserva su fila. El botón funciona solo para el año actual o uno posterior, y solo mientras el año no tiene feriados oficiales.
- `updateHoliday` y `removeHoliday` cambian una fila por su fecha. Mover un feriado a una fecha que ya tiene uno falla con `23505` y no cambia nada.

## Eliminación de empresas (spec 05)
- `delete_client_company(p_id uuid)` elimina una empresa cliente y todos los clientes que apuntan a ella, activos e inactivos, en una sola transacción. Devuelve el número de clientes eliminados, o `null` si la empresa no existe.
- `delete_internal_company(p_id uuid)` también elimina las plantillas de la empresa, activas e inactivas. Devuelve una fila con `deleted_clients` y `background_paths` (la `background_path` de cada plantilla eliminada), o ninguna fila si la empresa no existe. La aplicación elimina esos archivos después de la transacción (spec 06, [Archivos en Storage](architecture.md#4-reglas-transversales)). La función se volvió a crear en la migración `20261222120100_company_deletion_templates.sql`, que también vuelve a aplicar sus grants.
- Ambas son `security invoker` con `search_path = ''`, así que RLS y los privilegios de tabla se aplican al usuario que llama. El permiso de ejecución se quita de `public` y `anon` y se concede a `authenticated` (migración `20261221120000_company_deletion.sql`).
- Las llaves foráneas de `clients` hacia ambas empresas no tienen `on delete cascade`: un `delete` directo de una empresa con clientes falla con un error de llave foránea, así que la eliminación en cascada solo ocurre con estas funciones.

## Seguridad a nivel de fila (RLS)
- RLS activado en todas las tablas.
- Los usuarios autenticados pueden leer y escribir las tablas del MVP (sin roles); `email_log` es de solo lectura para ellos, y `settings` no tiene borrado ([spec 09](../../specs/es/09-manual-send.md)).
- `internal_companies` tiene políticas `select`, `insert`, `update` y `delete` para `authenticated` (spec 02). La aplicación desactiva las filas por defecto; el borrado físico (spec 05) elimina un cliente con un `delete` directo de su fila, y una empresa con las funciones de [Eliminación de empresas](#eliminación-de-empresas-spec-05) ([BR-13](business-rules.md#br-13-borrado-lógico)).
- `client_companies` tiene las mismas cuatro políticas para `authenticated` (spec 03).
- `clients` tiene las mismas cuatro políticas para `authenticated` (spec 04).
- `holidays` tiene las mismas cuatro políticas para `authenticated` (spec 12).
- `templates` tiene las mismas cuatro políticas para `authenticated` (spec 06). Sus archivos de fondo están en el bucket privado `template-backgrounds`: `storage.objects` da a `authenticated` `select`, `insert` y `delete` solo en ese bucket, sin `update`, y nada para `anon`.
- Los usuarios anónimos no tienen acceso.
- RLS no sustituye los privilegios de tabla. Cada migración que crea una tabla también concede `select`, `insert`, `update` y `delete` a `authenticated` y quita todo a `anon`: producción no los concede por defecto, y sin el grant la aplicación falla con `permission denied` (corrección de la spec 02, migración `20261211185211_internal_companies_grants.sql`). `client_companies` (spec 03) los concede en su propia migración, `20261211200000_client_companies.sql`. `clients` (spec 04) los concede en `20261211210000_clients.sql`, y `templates` (spec 06) en `20261222120000_templates.sql`, y `holidays` (spec 12) en `20261230120000_holidays.sql`.
- Las tareas programadas y el envío de correos usan la clave de servicio, solo en código de servidor.

## Migraciones y datos de prueba
- El esquema cambia solo con migraciones en `supabase/migrations/` (Supabase CLI), nunca a mano en producción.
- Toda spec que cambie el esquema actualiza este documento (y su versión en inglés) en el mismo cambio.
- `supabase/seed.sql` solo contiene datos falsos, nunca datos reales de clientes. Los feriados oficiales de 2027 vienen de la migración `20261230120000_holidays.sql`; los años siguientes se cargan desde la app con un botón, no por migración (spec 12).

## Preguntas abiertas
- **Etapa 5:** si el Excel trae filas sin año de nacimiento, o `birth_date` guarda un año de relleno, o el esquema cambia a `birth_month` + `birth_day` + `birth_year` opcional.
