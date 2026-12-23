[English](../06-templates.md) · **Español**

# SPEC 06 — Plantillas de felicitación

> Traducción de `specs/06-templates.md`. Si difieren, manda la versión en inglés.

> **Status:** Implmementada
> **Depende de:** SPEC 02, SPEC 05
> **Fecha:** 2026-12-22
> **Objetivo:** Permitir a los usuarios con sesión administrar las plantillas de felicitación de cada empresa interna (subir un fondo, editar, desactivar, reactivar y eliminar), con máximo una plantilla activa por empresa y audiencia.

## Por qué existe esta spec

Abre la etapa 2 ([roadmap](../../docs/es/roadmap.md)). El roadmap planeaba una sola spec, `06-templates-and-images`. Esta spec la divide: el catálogo de plantillas va aquí, y generar la imagen con el nombre y el cumpleaños del cliente va en `07-greeting-images`. El catálogo se puede construir y usar sin elegir la fuente ni la posición del texto.

También es la primera spec que guarda archivos, así que introduce Supabase Storage. Y cambia la [spec 05](05-physical-deletion.md): eliminar una empresa interna ahora también elimina sus plantillas.

## Alcance

**Incluye:**

- Una migración con el enum `audience`, la tabla `templates` (RLS, políticas, permisos), el bucket privado de Storage `template-backgrounds` con sus políticas, y dos funciones que reemplazan la plantilla activa en una sola transacción.
- Una segunda migración que cambia `delete_internal_company` para que también elimine las plantillas de la empresa.
- Tipos de Supabase regenerados (`npm run db:types`).
- La sección **Plantillas** en `/templates`, con lista, página de "nueva" y página de "editar", y su enlace en el menú lateral.
- En la lista: búsqueda por nombre, filtro de estado, filtros por empresa interna y audiencia, paginación de 25, una miniatura del fondo, y las acciones de fila **Editar**, **Desactivar** o **Reactivar**, y **Eliminar**.
- Crear: nombre, empresa interna, audiencia y fondo (todos obligatorios). La plantilla nueva queda activa.
- Editar: solo nombre y fondo. La empresa interna y la audiencia se muestran, pero no se pueden cambiar.
- Fondos: PNG o JPG, exactamente 1700×1100 píxeles, máximo 4 MB, comprobados en el servidor a partir de los bytes del archivo.
- Crear o reactivar una plantilla cuando ya hay otra activa para la misma empresa y audiencia: un diálogo nombra la activa y, al confirmar, esta se desactiva y se reemplaza.
- Eliminación física de una plantilla y su archivo, con una confirmación sencilla.
- El diálogo para eliminar una empresa cuenta plantillas además de clientes, y pide escribir el nombre cuando hay de cualquiera de los dos.
- Actualización de los documentos globales que esta spec cambia, con sus copias en `docs/es/`.

**Fuera de alcance (para specs futuras):**

- La columna `config`: posición, tamaño, color y fuente de los dos textos que se escriben sobre el fondo, el nombre completo del cliente y el cumpleaños (`07-greeting-images`). El cumpleaños muestra solo día y mes ("9 DE DICIEMBRE"), nunca el año.
- Generar la imagen de felicitación, su vista previa con datos de ejemplo, los nombres largos y la elección de la fuente (`07-greeting-images`).
- El formato de la felicitación generada (`07-greeting-images`): se prefiere JPG de alta calidad, porque es más ligero para correo y WhatsApp. `next/og` produce PNG, así que la spec 07 debe decidir cómo convertirlo.
- Elegir la plantilla de un cliente ([BR-06](../../docs/es/business-rules.md), `07-greeting-images`).
- Redimensionar, recortar o convertir las imágenes subidas.
- Cambiar la empresa o la audiencia de una plantilla existente, o copiar una plantilla a otra empresa.
- Conservar los fondos anteriores de una plantilla después de reemplazarlos.
- Un proceso que limpie archivos huérfanos en Storage.
- Plantillas en `supabase/seed.sql`: necesitan archivos reales en Storage, así que se crean desde la pantalla.

## Modelo de datos

### Migración `supabase/migrations/<timestamp>_templates.sql`

El timestamp debe ser posterior a `20261221120000_company_deletion.sql`.

```sql
create type audience as enum ('female','male','universal');

create table templates (
  id uuid primary key default gen_random_uuid(),
  internal_company_id uuid not null references internal_companies(id),
  name text not null check (char_length(name) between 1 and 100),
  audience audience not null,
  background_path text not null unique,      -- object name in the template-backgrounds bucket
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index templates_active_uniq
  on templates (internal_company_id, audience) where active;

-- RLS, the four policies for authenticated, the grants, and none for anon:
-- same as the clients table (spec 04).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('template-backgrounds', 'template-backgrounds', false, 4194304,
        array['image/png','image/jpeg']);
-- Policies on storage.objects for authenticated: select, insert and delete,
-- each limited to bucket_id = 'template-backgrounds'. No update, none for anon.
```

Diferencias con el esquema objetivo de [database.md](../../docs/es/database.md): `config` se agrega en la spec 07; `width` y `height` se quitan, porque todo fondo mide 1700×1100; `created_at`, la validación de longitud del nombre y `background_path` único son nuevos.

Dos funciones en la misma migración, `security invoker` con `search_path = ''`, ejecutables solo por `authenticated` (como en la spec 05):

```sql
-- Inserts an active template. When p_replace_id is given, that template is
-- deactivated first, if it belongs to the same company and audience.
create_template(p_internal_company_id uuid, p_name text, p_audience public.audience,
                p_background_path text, p_replace_id uuid default null) returns uuid

-- Activates a template, deactivating p_replace_id first under the same condition.
-- Returns false when p_id does not exist.
activate_template(p_id uuid, p_replace_id uuid default null) returns boolean
```

Si está activa una plantilla distinta de `p_replace_id`, `templates_active_uniq` rechaza la escritura (error `23505`) y nada cambia.

### Migración `supabase/migrations/<timestamp>_company_deletion_templates.sql`

Cambia el tipo de retorno, así que la función se borra y se crea de nuevo, y se vuelven a aplicar sus permisos de ejecución:

```sql
drop function public.delete_internal_company(uuid);
create function public.delete_internal_company(p_id uuid)
returns table (deleted_clients integer, background_paths text[])
```

En una sola transacción elimina los clientes, las plantillas (reuniendo sus `background_path`) y la empresa. Devuelve una fila, o ninguna cuando la empresa no existe. `delete_client_company` no cambia.

### Archivos en Storage

- El nombre del objeto es un UUID nuevo sin extensión, guardado en `background_path`. El tipo de contenido se guarda con el objeto.
- Un objeto nunca se sobrescribe: un fondo nuevo siempre es un objeto nuevo. Por eso su URL se puede guardar en caché sin riesgo.
- **Primero se sube y después se escribe la fila.** Si la fila no se puede escribir, se quita el objeto nuevo.
- **Primero se escribe la fila y después se quita el objeto anterior.** Aplica al cambiar el fondo, eliminar una plantilla y eliminar una empresa. Si falla el borrado del archivo, el error se registra y el usuario ve éxito de todos modos: el archivo sobrante no es accesible desde la aplicación.

`GET /templates/backgrounds/[path]` entrega un fondo. Comprueba la sesión con `getUser()` (401 si no hay), valida `path` con `z.uuid()` (404), descarga el objeto con el cliente de sesión (404 si no existe) y responde con su tipo de contenido y `Cache-Control: private, max-age=31536000, immutable`. Las miniaturas usan `next/image` con `unoptimized` y carga diferida.

### Funciones de dominio

Puras, en `src/lib/domain/`, con pruebas:

```ts
// template-background.ts
const BACKGROUND_WIDTH = 1700;                   // pixels
const BACKGROUND_HEIGHT = 1100;
const MAX_BACKGROUND_BYTES = 4 * 1024 * 1024;
type BackgroundType = "image/png" | "image/jpeg";
readImageInfo(bytes: Uint8Array): { type: BackgroundType; width: number; height: number } | null
checkBackground(bytes: Uint8Array):
  | { ok: true; type: BackgroundType }
  | { ok: false; error: string }                 // message in Interface text

// template-audience.ts
audienceLabel(audience: Audience): string        // "Mujer" | "Hombre" | "Universal"

// company-deletion.ts (changed)
type CompanyContents = { clients: number; templates: number };
needsTypedConfirmation(contents: CompanyContents): boolean   // clients + templates > 0
deletionWarning(contents: CompanyContents): string
companyDeletedMessage(deleted: CompanyContents): string
```

`readImageInfo` lee el bloque `IHDR` del PNG o el segmento `SOF` del JPEG. Devuelve `null` con cualquier otro contenido, sin importar el nombre del archivo ni el tipo declarado. No se agrega ninguna dependencia.

`src/lib/list-params.ts` agrega `parseAudience(raw): Audience | undefined`; cualquier cosa que no sea uno de los tres valores significa todas las audiencias.

### Acceso a datos

`src/lib/db/templates.ts` (solo servidor, cliente de sesión):

```ts
listTemplates({ q, status, internalCompany, audience, page }): Promise<TemplateList>
getTemplate(id): Promise<TemplateRow | null>                    // with internal_company { name, active }
findActiveTemplate(internalCompanyId, audience): Promise<{ id: string; name: string } | null>
insertTemplate(input, replaceId?): Promise<{ ok: true } | { ok: false; reason: "conflict" }>
updateTemplate(id, { name, background_path? }): Promise<boolean>   // false when not found
activateTemplate(id, replaceId?): Promise<{ ok: true } | { ok: false; reason: "conflict" | "not-found" }>
deactivateTemplate(id): Promise<void>
removeTemplate(id): Promise<string | null>                      // its background_path, or null when not found
countTemplates(internalCompanyId): Promise<number>              // active and inactive
```

`src/lib/db/template-backgrounds.ts` (solo servidor):

```ts
uploadBackground(bytes, type): Promise<string>                  // the new path
downloadBackground(path): Promise<Blob | null>
removeBackgrounds(paths: string[]): Promise<void>               // logs a failure, never throws
```

`removeInternalCompany(id)` en `internal-companies.ts` ahora devuelve `{ deletedClients: number; backgroundPaths: string[] } | null`.

### Server Actions

Todas llaman a `requireUser()`, validan los ids con `z.uuid()` y revalidan `/templates`.

| Archivo | Acción | Qué hace |
|---|---|---|
| `templates/actions.ts` | `createTemplate(formData)` | Valida los campos, el fondo y que la empresa esté activa. Busca un conflicto antes de subir. Sube y luego inserta. |
| `templates/actions.ts` | `updateTemplate(id, formData)` | Valida el nombre y, si se eligió un archivo, el fondo. Ignora cualquier empresa o audiencia enviada. |
| `templates/actions.ts` | `deactivateTemplate(id)` | Pone `active = false`. |
| `templates/actions.ts` | `reactivateTemplate(id, replaceId?)` | Se niega si la empresa está inactiva. Después activa, o devuelve el conflicto. |
| `templates/actions.ts` | `deleteTemplate(id)` | Elimina la fila y después su archivo. |
| `internal-companies/actions.ts` | `countInternalCompanyContents(id)` | Sustituye a `countInternalCompanyClients`; devuelve `CompanyContents`. |
| `internal-companies/actions.ts` | `deleteInternalCompany(id, confirmName)` | Usa `CompanyContents` para comprobar el nombre y para el resultado, quita los archivos de fondo y también revalida `/templates`. |
| `client-companies/actions.ts` | `countClientCompanyContents(id)`, `deleteClientCompany(id, confirmName)` | La misma forma, siempre con `templates: 0`. |

```ts
type TemplateConflict = { id: string; name: string };   // the active template to replace

type TemplateFormResult =
  | { ok: true }
  | { ok: false; conflict: TemplateConflict }
  | { ok: false; error?: string;
      fieldErrors?: Partial<Record<"name" | "internalCompanyId" | "audience" | "background", string>> };
```

`reactivateTemplate` devuelve `{ ok: true }`, `{ ok: false; conflict }` o `{ ok: false; error }`.

**Regla de conflicto.** El diálogo confirma el reemplazo de una plantilla específica, así que la segunda llamada envía su id (`replaceId`). Si la plantilla activa ya no es esa, la acción devuelve el nuevo conflicto y el diálogo muestra el nuevo nombre. Si ya no hay ninguna activa, la escritura continúa.

### Comportamiento del formulario

- El formulario se envía desde `onSubmit` con su `FormData`, no con la propiedad `action` del formulario: React reinicia el formulario después de un `action`, y un campo de archivo no se puede volver a llenar desde código. Así el archivo elegido se conserva tras un error de validación y durante el diálogo de reemplazo.
- El navegador comprueba el tamaño y el tipo del archivo antes de enviar. El servidor repite todas las comprobaciones y agrega las dimensiones.
- `next.config.ts` define `experimental.serverActions.bodySizeLimit` en `"4.2mb"`: el valor por defecto es 1 MB, y el archivo de 4 MB necesita espacio para el resto del formulario.
- El formulario de edición muestra el fondo actual. Dejar el archivo vacío lo conserva.

### Texto de la interfaz (español)

| Dónde | Texto |
|---|---|
| Menú y títulos de página | "Plantillas", "Nueva plantilla", "Editar plantilla" |
| Lista | "Agregar", "Buscar por nombre", "Buscar", "Activas", "Inactivas", "Todas"; insignias "Activa", "Inactiva" |
| Filtros | "Empresa interna" ("Todas las empresas"), "Audiencia" ("Todas las audiencias", "Mujer", "Hombre", "Universal"); botón "Filtrar" |
| Columnas | "Fondo", "Nombre", "Empresa interna", "Audiencia", "Estado" |
| Estado vacío / sin resultados | "No hay plantillas." + "Agregar plantilla" / "No hay resultados." |
| Formulario | "Nombre", "Empresa interna", "Audiencia", "Fondo"; ayuda "PNG o JPG de 1700 × 1100 píxeles, máximo 4 MB. Sin el nombre ni la fecha del cliente."; al editar, "Fondo actual" y "Cambiar fondo (opcional)"; botones "Guardar", "Cancelar" |
| Errores de campo | "Escribe el nombre." · "El nombre no puede pasar de 100 caracteres." · "Elige la empresa interna." · "Elige una empresa interna activa." · "Elige la audiencia." · "Elige la imagen de fondo." |
| Errores del fondo | "El fondo debe ser una imagen PNG o JPG." · "El fondo no puede pesar más de 4 MB." · "El fondo debe medir 1700 × 1100 píxeles; esta imagen mide W × H." |
| Diálogo de reemplazo | Título "¿Reemplazar la plantilla activa?"; texto "«Name» ya está activa para Company y audiencia Audience. Si continúas, se desactivará."; botones "Cancelar", "Reemplazar" |
| Diálogo de desactivar | Título "¿Desactivar «Name»?"; texto "La empresa se quedará sin plantilla activa para esta audiencia. Puedes reactivarla después."; botones "Cancelar", "Desactivar" |
| Diálogo de eliminar | Título "¿Eliminar «Name»?"; texto "Se eliminará permanentemente junto con su fondo. Esta acción no se puede deshacer."; si está activa, también "Esta plantilla está activa. Si solo quieres dejar de usarla, usa Desactivar."; botones "Cancelar", "Eliminar" |
| Reactivación rechazada | "No se puede reactivar: la empresa interna «Name» está inactiva. Reactívala primero." |
| Avisos | "Plantilla guardada." · "Plantilla desactivada." · "Plantilla reactivada." · "Plantilla eliminada." |
| Errores | "No se encontró la plantilla." · "No se pudo subir el fondo. Vuelve a intentarlo." |
| Diálogo de empresa, conteo (sustituye los textos de la spec 05) | "Contando registros…" · "No se pudieron contar los registros. Vuelve a intentarlo." |

`deletionWarning` conserva los textos de la spec 05 cuando solo hay clientes. Los casos nuevos, todos seguidos de "Esta acción no se puede deshacer.":

| Contenido | Texto |
|---|---|
| 1 plantilla | "Se eliminarán permanentemente la empresa y su única plantilla." |
| T plantillas | "Se eliminarán permanentemente la empresa y sus T plantillas (activas e inactivas)." |
| Clientes y plantillas | "Se eliminarán permanentemente la empresa, C clientes y T plantillas (activos e inactivos)." ("1 cliente" y "1 plantilla" en singular) |

`companyDeletedMessage` enumera lo eliminado: "Empresa eliminada.", "Empresa eliminada junto con 2 plantillas.", "Empresa eliminada junto con 20 clientes y 1 plantilla."

### Estructura resultante

```
next.config.ts                              + serverActions.bodySizeLimit
supabase/migrations/
  <timestamp>_templates.sql
  <timestamp>_company_deletion_templates.sql
src/
  app/(app)/
    layout.tsx                              + "Plantillas" menu link
    _components/delete-company-dialog.tsx   counts clients and templates
    internal-companies/                     actions.ts and row actions: CompanyContents
    client-companies/                       actions.ts and row actions: CompanyContents
    templates/
      page.tsx, loading.tsx, actions.ts, schema.ts, schema.test.ts
      new/page.tsx
      [id]/edit/page.tsx
      backgrounds/[path]/route.ts
      _components/
        template-filters.tsx, template-table.tsx, template-form.tsx,
        template-row-actions.tsx, replace-template-dialog.tsx
  lib/
    list-params.ts, list-params.test.ts     + parseAudience
    domain/
      template-background.ts, template-background.test.ts
      template-audience.ts, template-audience.test.ts
      company-deletion.ts, company-deletion.test.ts   changed
    db/
      database.types.ts                     regenerated
      templates.ts, template-backgrounds.ts
      internal-companies.ts                 removeInternalCompany changed
```

## Plan de implementación

1. **Migración de plantillas y tipos.** Crear `<timestamp>_templates.sql` con el enum, la tabla, el índice, RLS, permisos, bucket, políticas de Storage y las dos funciones. Ejecutar `npm run db:types`. Comprobar: `npm run db:reset` la aplica; se rechaza una segunda plantilla activa para la misma empresa y audiencia; `create_template` con `p_replace_id` deja activa solo la nueva; anon no puede leer la tabla, ejecutar las funciones ni leer el bucket.
2. **Funciones de dominio y parámetro de lista.** Crear `template-background.ts` y `template-audience.ts`, y agregar `parseAudience`, con pruebas. Las pruebas del fondo construyen arreglos de bytes pequeños en código: un PNG y un JPEG de 1700×1100, cada uno con otra medida, un GIF, un archivo truncado, uno vacío y uno de más de 4 MB. Comprobar: `npm test` pasa.
3. **Acceso a datos.** Crear `src/lib/db/templates.ts` y `src/lib/db/template-backgrounds.ts`. Comprobar: `npm run typecheck` y `npm run build` pasan.
4. **Eliminación de empresas con plantillas.** Crear `<timestamp>_company_deletion_templates.sql` y regenerar los tipos. Actualizar `company-deletion.ts` y sus pruebas, `removeInternalCompany`, las acciones y los menús de fila de ambos catálogos, y el diálogo compartido. Comprobar: con una plantilla insertada por SQL en una empresa sin clientes, el diálogo muestra "su única plantilla", pide el nombre y elimina ambas; eliminar una empresa solo con clientes y eliminar una empresa cliente funcionan como en la spec 05.
5. **Página de lista.** Crear la ruta que entrega los fondos, `/templates` con sus filtros, tabla, tarjetas, estados vacíos y esqueleto, y el enlace del menú. Comprobar: sin plantillas aparece el estado vacío; los filtros están en la URL; la ruta de fondos devuelve 401 sin sesión y 404 con una ruta desconocida.
6. **Crear.** Definir `bodySizeLimit`. Crear `schema.ts` con sus pruebas, `createTemplate`, la página "nueva", `template-form.tsx` y `replace-template-dialog.tsx`. Comprobar: en el navegador, crear una plantilla con un fondo real y ver su miniatura; probar una medida incorrecta, un archivo de texto renombrado y un archivo de más de 4 MB; crear una segunda para la misma empresa y audiencia, cancelando una vez y confirmando otra.
7. **Editar.** Agregar `updateTemplate` y la página de edición. Comprobar: cambiar solo el nombre (mismo fondo); cambiar el fondo (miniatura nueva y el objeto anterior ya no está en el bucket); un id desconocido muestra la página de no encontrado.
8. **Desactivar, reactivar y eliminar.** Agregar las tres acciones y `template-row-actions.tsx`. Comprobar: cada acción en el navegador, incluida una reactivación que reemplaza la plantilla activa y una rechazada porque la empresa está inactiva; tras eliminar, el objeto ya no está en el bucket.
9. **Documentación.** Actualizar cada documento y su copia en `docs/es/`, subiendo la versión y agregando una línea de cambios:
   - `docs/product-spec.md`: etapa 2 (lo que se decide aquí) y la pregunta de §7 sobre los diseños, ya respondida: los fondos salen de Canva con una medida estándar de 1700×1100 píxeles, exportados sin el nombre ni la fecha. La pregunta de la fuente sigue abierta para la spec 07, con la nota de que será una de Google Fonts parecida a la que se usa en Canva (la del ejemplo parece Montserrat). La etapa 2 también registra que la felicitación muestra el nombre completo y el cumpleaños (día y mes, sin año).
   - `docs/business-rules.md`: nueva BR-14 (una plantilla activa por empresa y audiencia; activar otra la reemplaza tras una confirmación); BR-13 incluye las plantillas.
   - `docs/database.md`: `templates`, el bucket y sus políticas, las funciones, el nuevo resultado de `delete_internal_company`, y la pregunta abierta que menciona `07-manual-send`.
   - `docs/architecture.md`: carpetas de §3, y Storage con el orden de subida y borrado.
   - `docs/ui-ux.md` §3: subida de archivos, miniaturas en listas y el diálogo de reemplazo; el patrón de eliminar cuenta plantillas.
   - `docs/roadmap.md`: la etapa 2 tiene `06-templates` y `07-greeting-images`; las specs planeadas posteriores suben en uno (`08-manual-send`, `09-summaries-history-settings`, `10-holidays`, `11-daily-greeting`, `12-import`); el estado de `04-clients` se corrige a `Implemented`.

   Comprobar: las copias en español coinciden con las versiones en inglés, y ningún documento apunta a un número planeado anterior.

## Criterios de aceptación

- [ ] `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` pasan en local, y el workflow de CI pasa en el pull request.
- [ ] `npm run db:reset` aplica ambas migraciones sin errores.
- [x] Solo con la anon key, no se puede leer ni escribir `templates`, no se puede leer ni escribir el bucket, y no se pueden ejecutar `create_template`, `activate_template` ni `delete_internal_company`.
- [x] La base de datos rechaza una segunda plantilla activa para la misma empresa interna y audiencia, y acepta cualquier cantidad de inactivas.
- [x] El menú lateral (escritorio y móvil) tiene un enlace "Plantillas" que abre `/templates`.
- [x] La lista muestra por defecto solo las plantillas activas, ordenadas por nombre, con miniatura, nombre, empresa interna, audiencia y estado.
- [x] `q`, `status`, `internalCompany`, `audience` y `page` están en la URL, y cada uno se conserva al cambiar los demás, excepto `page`, que vuelve a 1.
- [x] Crear una plantilla con un PNG o JPG válido muestra "Plantilla guardada." y la plantilla aparece activa en la lista con su miniatura.
- [x] Una imagen de 1080×1350 se rechaza con "El fondo debe medir 1700 × 1100 píxeles; esta imagen mide 1080 × 1350."
- [x] Un archivo de texto renombrado a `.png` se rechaza con "El fondo debe ser una imagen PNG o JPG.", y un archivo de más de 4 MB con "El fondo no puede pesar más de 4 MB."
- [ ] Un fondo válido de 3.9 MB o más se acepta, en local y en la vista previa de Vercel.
- [x] Tras un error de validación se conservan los valores escritos y el archivo elegido.
- [x] El selector de empresa muestra solo empresas internas activas; un envío falsificado con una inactiva muestra "Elige una empresa interna activa." y no guarda nada.
- [x] Crear una plantilla cuando ya hay una activa para esa empresa y audiencia abre el diálogo de reemplazo con su nombre. "Cancelar" no guarda nada y conserva el formulario; "Reemplazar" deja activa la nueva e inactiva la otra.
- [x] Si la plantilla activa cambió mientras el diálogo estaba abierto, confirmar no la reemplaza: el diálogo muestra el nuevo nombre.
- [x] Editar cambia el nombre sin subir un archivo. La empresa y la audiencia no se pueden editar, y un envío falsificado no las cambia.
- [x] Cambiar el fondo muestra la imagen nueva en la lista y quita el objeto anterior del bucket.
- [x] `/templates/<uuid-desconocido>/edit` y `/templates/abc/edit` muestran la página de no encontrado.
- [x] "Desactivar" pide confirmación y muestra "Plantilla desactivada."
- [x] "Reactivar" sin otra plantilla activa para esa empresa y audiencia muestra "Plantilla reactivada." sin diálogo; si hay una, abre el diálogo de reemplazo.
- [x] Reactivar una plantilla cuya empresa interna está inactiva se rechaza con el mensaje de Texto de la interfaz.
- [x] "Eliminar" quita la fila y su objeto del bucket y muestra "Plantilla eliminada."; en una plantilla activa el diálogo sugiere Desactivar.
- [x] Eliminar una empresa interna con plantillas y sin clientes muestra el número de plantillas y exige el nombre exacto.
- [x] Eliminar una empresa interna con clientes y plantillas muestra ambos números, elimina todo junto con los objetos de los fondos, y el aviso muestra ambos números.
- [x] Eliminar una empresa interna sin clientes ni plantillas sigue usando el diálogo sencillo, y eliminar una empresa cliente se comporta como en la spec 05.
- [x] `GET /templates/backgrounds/<path>` devuelve 401 sin sesión, 404 con una ruta desconocida o inválida, y en otro caso la imagen con un encabezado de caché privado e inmutable.
- [x] En una pantalla del ancho de un teléfono la lista muestra tarjetas apiladas y el formulario no tiene desplazamiento horizontal.
- [x] Toda Server Action nueva comprueba la sesión y valida su entrada en el servidor.
- [x] `npm test` cubre `readImageInfo`, `checkBackground`, `audienceLabel`, `parseAudience`, el esquema de plantilla y las tres funciones modificadas de `company-deletion.ts`.
- [x] Todo módulo y símbolo exportado que se crea o cambia tiene su comentario TSDoc (excepto `src/components/ui/` y `database.types.ts`).
- [x] Los documentos del paso 9 y sus copias en `docs/es/` están actualizados.

## Decisiones

Los puntos marcados *(decisión mía)* no se preguntaron durante la definición y conviene comprobarlos al revisar esta spec.

- **Sí:** dividir la etapa 2 en el catálogo (esta spec) y la generación de imágenes (spec 07). **No:** una sola spec, que mezcla archivos, pantallas y generación, y depende de la fuente.
- **Sí:** los usuarios suben los fondos desde una pantalla. **No:** cargarlos por migración o script, que hace que cada cambio de diseño dependa de un desarrollador.
- **Sí:** `config` se agrega en la spec 07, junto a la imagen que afecta. **No:** pedir posición, tamaño y color ahora, sin una vista previa real para comprobarlos.
- **Sí:** PNG o JPG de exactamente 1700×1100 y hasta 4 MB, para que los textos siempre caigan en el mismo lugar. Las felicitaciones se envían por correo y WhatsApp, no se imprimen, y esta medida conserva la proporción 17:11 del diseño de ejemplo con archivos más ligeros; los diseños con otra medida se ajustan en Canva antes de subirlos. **No:** 2550×1650, la medida del ejemplo, que solo ayuda para imprimir y hace más pesados los adjuntos. **No:** 1080×1080, la medida supuesta al inicio. **No:** aceptar cualquier medida y ajustarla en el sistema, que recortaría o deformaría el diseño y agrega procesamiento de imagen. **No:** solo PNG, que produce archivos más pesados.
- **Sí:** reemplazar la plantilla activa tras una confirmación. **No:** rechazar y pedir que se desactive antes la otra, que agrega pasos.
- **Sí:** el reemplazo se hace en una función de Postgres. **No:** dos llamadas separadas, que pueden dejar a la empresa sin plantilla activa si falla la segunda.
- **Sí:** la confirmación aplica a una plantilla específica (`replaceId`). **No:** una simple bandera de "reemplaza la que esté activa", que podría desactivar una plantilla que el usuario nunca vio. *(decisión mía)*
- **Sí:** solo se pueden editar el nombre y el fondo. **No:** editar la empresa o la audiencia, que también necesitaría el flujo de reemplazo; crear otra plantilla lo resuelve.
- **Sí:** las plantillas se pueden desactivar y eliminar físicamente, igual que los clientes.
- **Sí:** eliminar una empresa interna elimina sus plantillas y archivos. **No:** bloquear la eliminación hasta quitarlas una por una.
- **Sí:** escribir el nombre de la empresa cuando tiene clientes o plantillas. **No:** el diálogo sencillo cuando solo hay plantillas, porque también se pierden los diseños subidos.
- **Sí:** una tabla con miniaturas, como las otras listas. **No:** una galería de tarjetas, que es un patrón de lista nuevo.
- **Sí:** una empresa con plantillas activas se puede desactivar, y sus plantillas no cambian. BR-12 ya garantiza que no tiene clientes activos, así que no se usan. *(decisión mía)*
- **Sí:** se rechaza reactivar una plantilla de una empresa inactiva, como con los clientes en la spec 04. *(decisión mía)*
- **Sí:** dos plantillas pueden tener el mismo nombre; la empresa y la audiencia las distinguen. *(decisión mía)*
- **Sí:** un bucket privado, entregado por una ruta que comprueba la sesión, con una URL estable que el navegador puede guardar en caché. **No:** un bucket público. **No:** URLs firmadas, que cambian en cada visita, así que cada miniatura se descargaría de nuevo. *(decisión mía)*
- **Sí:** sin columnas `width` y `height`, porque la medida es fija. Si se necesita otra, una migración las agrega. *(decisión mía)*
- **Sí:** leer las dimensiones con una función pura pequeña. **No:** una biblioteca de imágenes solo para esta comprobación. *(decisión mía)*
- **Sí:** subir mediante una Server Action. **No:** subir desde el navegador directo a Storage, que se salta la comprobación del contenido en el servidor. *(decisión mía)*

## Riesgos

| Riesgo | Mitigación |
|---|---|
| Vercel limita el cuerpo de la petición de una función (4.5 MB hasta donde sabemos), cerca de nuestro máximo | Límite de 4 MB por archivo y `4.2mb` para toda la petición; el paso 6 comprueba el límite vigente de Vercel, y un criterio de aceptación prueba un archivo de 3.9 MB en la vista previa |
| Falla el borrado de un archivo y queda huérfano en el bucket | La fila es la fuente de verdad; el fallo se registra; el sobrante no es accesible desde la aplicación |
| La migración que cambia `delete_internal_company` llega a producción antes que el código nuevo, o después | Desplegar ambos juntos; mientras tanto, eliminar una empresa interna puede fallar o mostrar un conteo incorrecto, y nada más se afecta |
| Las miniaturas cargan la imagen completa (hasta 4 MB cada una) | Carga diferida y caché privada de un año; se esperan pocas plantillas (hasta 3 activas por empresa) |
| Los diseños exportados de Canva salen con medidas distintas | El formulario indica la medida requerida, y el error muestra la medida de la imagen elegida |
| Se sube un fondo que todavía tiene los marcadores del nombre o la fecha | La ayuda del formulario pide exportarlo sin ellos; la miniatura y la página de edición muestran la imagen, y se puede reemplazar |
| Un fondo válido no se genera bien en la spec 07 (p. ej. un JPG en CMYK) | La spec 07 empieza validando una plantilla real; los fondos se pueden reemplazar desde la página de edición |

## Qué **no** está en esta spec

- Posición, tamaño, color y fuente del nombre y el cumpleaños.
- Generación y vista previa de la imagen de felicitación.
- Selección de la plantilla de un cliente.
- Redimensionar o convertir imágenes.
- Cambiar la empresa o la audiencia de una plantilla.
- Historial de fondos o limpieza de archivos huérfanos.

Cada una de esas, si llega, va en su propia spec.
