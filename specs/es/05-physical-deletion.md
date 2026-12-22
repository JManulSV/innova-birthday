[English](../05-physical-deletion.md) · **Español**

# SPEC 05 — Eliminación física

> Traducción de `specs/05-physical-deletion.md`. Si difieren, manda la versión en inglés.

> **Status:** Implemented
> **Depende de:** SPEC 02, SPEC 03, SPEC 04
> **Fecha:** 2026-12-21
> **Objetivo:** Permitir a los usuarios con sesión eliminar permanentemente empresas internas, empresas cliente y clientes, donde eliminar una empresa también elimina todos sus clientes tras una confirmación que muestra cuántos se eliminarán.

## Por qué existe esta spec

La etapa 1 salió solo con borrado lógico ([BR-13](../../docs/business-rules.md#br-13-soft-delete)): las specs 02, 03 y 04 dejaron fuera la eliminación física a propósito. El equipo ahora quiere poder quitar registros de forma definitiva (datos de prueba, errores, empresas que ya no existen), manteniendo la desactivación como la acción normal.

Esta spec cambia dos reglas de negocio: BR-12 deja de bloquear la eliminación (sigue bloqueando la desactivación), y BR-13 pasa a ser "desactivar es lo normal, eliminar es la excepción". Se inserta antes de la etapa 2, así que los números de spec planeados en el [roadmap](../../docs/roadmap.md) suben en uno.

## Alcance

**Incluye:**

- Una acción **Eliminar** en el menú de fila de las tres listas (`/internal-companies`, `/client-companies`, `/clients`), para filas activas e inactivas.
- Eliminar un cliente: un diálogo de confirmación sencillo que nombra al cliente.
- Eliminar una empresa sin clientes (activos o inactivos): el mismo diálogo sencillo.
- Eliminar una empresa con clientes: un diálogo que muestra cuántos clientes se eliminarán y un campo de texto donde el usuario escribe el nombre de la empresa para habilitar el botón.
- Una línea extra de advertencia en todo diálogo de eliminación cuando la fila está activa, que sugiere **Desactivar**.
- Eliminar una empresa elimina sus clientes (activos e inactivos) y la empresa en una sola transacción, mediante una función de Postgres por tipo de empresa llamada con `rpc`.
- Una migración con las dos funciones, `security invoker` (aplica RLS), ejecutables solo por `authenticated`.
- Tipos de Supabase regenerados (`npm run db:types`).
- Funciones de dominio puras para los textos de eliminación y la confirmación escrita, con pruebas.
- Actualización de `business-rules.md` (BR-12, BR-13), `product-spec.md` (etapa 1), `database.md`, `ui-ux.md` y `roadmap.md`, con sus copias en `docs/es/`.

**Fuera de alcance (para specs futuras):**

- Qué pasa con `email_log` (historial de envíos) cuando se elimina un cliente. La tabla todavía no existe; la spec 06 (envío manual) lo decide. Queda como pregunta abierta en `database.md`.
- Un botón de eliminar en las páginas de edición ("zona de peligro").
- Eliminación masiva (seleccionar varias filas).
- Deshacer, papelera o bitácora de eliminaciones.
- Roles o permisos: todo usuario con sesión puede eliminar, igual que hoy todo usuario con sesión puede escribir.
- Reasignar clientes a otra empresa antes de eliminar.
- Eliminar desde la consola de la base de datos: las llaves foráneas siguen bloqueando un `delete` simple de una empresa con clientes.

## Modelo de datos

No cambian tablas ni columnas. Las llaves foráneas de `clients` hacia las dos tablas de empresas se quedan como están (sin `on delete cascade`).

### Migración `supabase/migrations/<timestamp>_company_deletion.sql`

El timestamp debe ser posterior a `20261211210000_clients.sql`.

```sql
-- Deletes an internal company and all of its clients in one transaction.
-- Returns the number of clients deleted, or null when the company does not exist.
create function public.delete_internal_company(p_id uuid) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  deleted_clients integer;
begin
  delete from public.clients where internal_company_id = p_id;
  get diagnostics deleted_clients = row_count;
  delete from public.internal_companies where id = p_id;
  if not found then
    return null;
  end if;
  return deleted_clients;
end $$;

-- Same for client companies: deletes the clients whose client_company_id is p_id.
create function public.delete_client_company(p_id uuid) returns integer
  ... -- same body on client_companies / client_company_id

revoke execute on function public.delete_internal_company(uuid) from public, anon;
revoke execute on function public.delete_client_company(uuid) from public, anon;
grant execute on function public.delete_internal_company(uuid) to authenticated;
grant execute on function public.delete_client_company(uuid) to authenticated;
```

`security invoker` significa que la función corre con los privilegios de quien la llama, así que aplican las políticas `delete` y los permisos que ya existen en las tres tablas. El cuerpo de una función es una transacción: si algún `delete` falla, no se elimina nada.

Cuando la empresa no existe, ningún cliente puede apuntar a ella, así que el primer `delete` no borra nada y se devuelve `null`.

### Acceso a datos

`src/lib/db/clients.ts` agrega:

```ts
removeClient(id): Promise<boolean>                    // true if a row was deleted
countClients({ internalCompanyId } | { clientCompanyId }): Promise<number>   // active and inactive
```

`src/lib/db/internal-companies.ts` y `src/lib/db/client-companies.ts` agregan:

```ts
removeInternalCompany(id): Promise<number | null>     // rpc delete_internal_company: deleted clients, or null if not found
removeClientCompany(id): Promise<number | null>       // rpc delete_client_company
```

Los nombres `remove…` evitan chocar con las Server Actions `delete…` que los importan.

### Funciones de dominio

`src/lib/domain/company-deletion.ts`, pura, con `company-deletion.test.ts`:

```ts
needsTypedConfirmation(clientCount: number): boolean          // clientCount > 0
isConfirmationMatch(typed: string, name: string): boolean     // typed.trim() === name (case-sensitive)
deletionWarning(clientCount: number): string                  // dialog text, see Interface text
companyDeletedMessage(deletedClients: number): string         // toast, see Interface text
```

### Server Actions

Todas devuelven `ActionResult` (`src/lib/action-result.ts`), llaman a `requireUser()`, validan el id con `z.uuid()` y llaman a `revalidatePath`.

| Archivo | Acción | Hace |
|---|---|---|
| `clients/actions.ts` | `deleteClient(id)` | `removeClient`; no encontrado → "No se encontró el cliente." Revalida `/clients`. |
| `internal-companies/actions.ts` | `countInternalCompanyClients(id)` → `ActionResult<number>` | `countClients`, para el diálogo. |
| `internal-companies/actions.ts` | `deleteInternalCompany(id, confirmName)` | Carga la empresa (no encontrada → "No se encontró la empresa."). Cuenta sus clientes; si tiene alguno e `isConfirmationMatch(confirmName, company.name)` es falso, rechaza con "Escribe el nombre exacto de la empresa para confirmar." Luego `removeInternalCompany`. Revalida `/internal-companies` y `/clients`. Devuelve el número de clientes eliminados. |
| `client-companies/actions.ts` | `countClientCompanyClients(id)`, `deleteClientCompany(id, confirmName)` | Igual que las de empresa interna. |

La revisión del nombre en la acción protege contra envíos falsificados y contra una empresa que no tenía clientes al abrir el diálogo pero ahora sí. Una vez que el nombre coincide, la función elimina los clientes que la empresa tenga en ese momento, aunque el número haya cambiado después de abrir el diálogo ([Decisiones](#decisiones)).

### Comportamiento del diálogo

- **Cliente:** abre de inmediato; confirmar llama a `deleteClient`.
- **Empresa:** al abrir, llama a `count…Clients(id)`; mientras carga, el texto dice "Contando clientes…" y **Eliminar** está deshabilitado. Después:
  - 0 clientes: diálogo sencillo, como el del cliente.
  - 1 o más: `deletionWarning(n)`, un campo con la etiqueta "Escribe «Nombre» para confirmar", y **Eliminar** habilitado solo cuando `isConfirmationMatch` es verdadero.
  - Si el conteo falla: toast con "No se pudieron contar los clientes. Vuelve a intentarlo." y el diálogo se cierra.
- En todo diálogo, si la fila está activa, aparece una línea extra (el texto "Está activo" de [Textos de la interfaz](#textos-de-la-interfaz)) antes de los botones.
- **Eliminar** en el menú usa el estilo destructivo y va después de un separador, al final del menú.

### Textos de la interfaz

| Dónde | Texto |
|---|---|
| Acción de fila | "Eliminar" |
| Diálogo de cliente | Título "¿Eliminar «Nombre»?"; texto "Se eliminará permanentemente. Esta acción no se puede deshacer."; botones "Cancelar", "Eliminar" |
| Diálogo de empresa, sin clientes | Título "¿Eliminar «Nombre»?"; texto "Se eliminará permanentemente. Esta acción no se puede deshacer."; botones "Cancelar", "Eliminar" |
| Diálogo de empresa, cargando | "Contando clientes…" |
| Diálogo de empresa, con clientes (`deletionWarning`) | "Se eliminarán permanentemente la empresa y sus N clientes (activos e inactivos). Esta acción no se puede deshacer." · para N = 1: "Se eliminarán permanentemente la empresa y su único cliente. Esta acción no se puede deshacer." |
| Campo de confirmación | Etiqueta "Escribe «Nombre» para confirmar" |
| Está activo (cliente) | "Este cliente está activo. Si solo quieres ocultarlo, usa Desactivar." |
| Está activa (empresa) | "Esta empresa está activa. Si solo quieres ocultarla, usa Desactivar." |
| Toasts | "Cliente eliminado." · `companyDeletedMessage`: "Empresa eliminada." (0 clientes), "Empresa eliminada junto con 1 cliente.", "Empresa eliminada junto con N clientes." |
| Errores | "No se encontró el cliente." · "No se encontró la empresa." · "Escribe el nombre exacto de la empresa para confirmar." · "No se pudieron contar los clientes. Vuelve a intentarlo." |

### Estructura resultante

```
supabase/
  migrations/<timestamp>_company_deletion.sql
src/
  app/(app)/
    clients/
      actions.ts                              + deleteClient
      _components/client-row-actions.tsx      + "Eliminar" y su diálogo
    internal-companies/
      actions.ts                              + countInternalCompanyClients, deleteInternalCompany
      _components/internal-company-row-actions.tsx   + "Eliminar" y su diálogo
    client-companies/
      actions.ts                              + countClientCompanyClients, deleteClientCompany
      _components/client-company-row-actions.tsx     + "Eliminar" y su diálogo
    _components/
      delete-company-dialog.tsx               diálogo compartido de eliminar empresa (ambos catálogos)
  lib/
    domain/
      company-deletion.ts, company-deletion.test.ts
    db/
      database.types.ts                       regenerado
      clients.ts                              + removeClient, countClients
      internal-companies.ts                   + removeInternalCompany
      client-companies.ts                     + removeClientCompany
```

`delete-company-dialog.tsx` recibe el nombre de la empresa, si está activa y las dos acciones (contar y eliminar), así ambos catálogos comparten un componente.

## Plan de implementación

1. **Migración y tipos.** Crear `supabase/migrations/<timestamp>_company_deletion.sql` con ambas funciones y los permisos de ejecución, y correr `npm run db:types`. Verificar: `npm run db:reset` la aplica; con el seed, `select public.delete_internal_company('<id de Empresa interna 01>')` como `authenticated` devuelve 20 y deja 20 clientes; llamarla con un UUID desconocido devuelve `null`; llamarla solo con la llave anon se rechaza; un `delete from internal_companies` simple de una empresa con clientes sigue fallando por llave foránea; `npm run typecheck` pasa.
2. **Funciones de dominio.** Crear `src/lib/domain/company-deletion.ts` y sus pruebas. Las pruebas cubren: `needsTypedConfirmation` para 0, 1 y 5; `isConfirmationMatch` con el nombre exacto, espacios alrededor, mayúsculas distintas y un nombre parcial; `deletionWarning` para 1 y 5; `companyDeletedMessage` para 0, 1 y 5. Verificar: `npm test` pasa.
3. **Acceso a datos.** Agregar `removeClient` y `countClients` a `src/lib/db/clients.ts`, `removeInternalCompany` a `internal-companies.ts` y `removeClientCompany` a `client-companies.ts`. Verificar: `npm run typecheck` y `npm run build` pasan.
4. **Eliminar un cliente.** Agregar `deleteClient` a `clients/actions.ts` y el elemento **Eliminar** con su diálogo a `client-row-actions.tsx`, con la advertencia de fila activa. Verificar: en el navegador, eliminar un cliente inactivo (diálogo sencillo, toast "Cliente eliminado.", la fila desaparece de "Todas"); abrir el diálogo en un cliente activo y ver la advertencia; "Cancelar" no cambia nada.
5. **Diálogo compartido y empresas internas.** Crear `src/app/(app)/_components/delete-company-dialog.tsx`. Agregar `countInternalCompanyClients` y `deleteInternalCompany` a `internal-companies/actions.ts` y conectar **Eliminar** en `internal-company-row-actions.tsx`. Verificar: en el navegador, una empresa sin clientes muestra el diálogo sencillo y se elimina; "Empresa interna 01" muestra "Contando clientes…", luego el conteo, mantiene **Eliminar** deshabilitado hasta escribir el nombre exacto, y al confirmar muestra "Empresa eliminada junto con N clientes." y sus clientes ya no están en `/clients`.
6. **Empresas cliente.** Agregar `countClientCompanyClients` y `deleteClientCompany` a `client-companies/actions.ts` y conectar **Eliminar** en `client-company-row-actions.tsx` con el diálogo compartido. Verificar: las mismas revisiones del paso 5 con una empresa cliente con clientes y otra sin clientes.
7. **Documentación.** Actualizar cada documento de abajo y su copia en `docs/es/`, subiendo la versión y agregando una línea de "Cambios":
   - `docs/business-rules.md`: BR-12 bloquea solo la desactivación; eliminar una empresa con clientes los elimina tras una confirmación escrita. BR-13: desactivar es lo normal; la eliminación física está disponible, es permanente y no conserva referencias.
   - `docs/product-spec.md` etapa 1: la línea de borrado lógico refleja las nuevas BR-12 y BR-13.
   - `docs/database.md`: las dos funciones, sus permisos de ejecución, las líneas de Reglas y RLS que dicen "la app nunca elimina filas", y la pregunta abierta sobre `email_log` para la spec 06.
   - `docs/ui-ux.md` §3: el patrón "Eliminar / desactivar" (Eliminar después de un separador, confirmación escrita cuando una empresa tiene clientes, la advertencia de fila activa).
   - `docs/roadmap.md`: `05-physical-deletion` agregada en la etapa 1; los números de spec planeados después suben en uno (`06-templates-and-images`, `07-manual-send`, …).

   Verificar: `npm run format:check` pasa y las copias en español coinciden con las de inglés.

## Criterios de aceptación

- [x] `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` pasan localmente, y el workflow de CI pasa en el pull request.
- [x] `npm run db:reset` aplica la nueva migración sin errores.
- [x] `delete_internal_company` y `delete_client_company` existen, son `security invoker`, y solo `authenticated` puede ejecutarlas; una llamada solo con la llave anon se rechaza.
- [x] Un `delete` simple de una empresa que todavía tiene clientes falla por llave foránea (las llaves foráneas no se cambiaron a cascada).
- [x] El menú de fila de las tres listas muestra "Eliminar" al final, después de un separador, con estilo destructivo, en filas activas e inactivas.
- [x] Eliminar un cliente abre un diálogo con título "¿Eliminar «Nombre»?". Confirmar quita la fila de la base de datos, muestra "Cliente eliminado." y el cliente ya no aparece con "Todas". "Cancelar" no cambia nada.
- [x] El diálogo de eliminar de un cliente activo muestra "Este cliente está activo. Si solo quieres ocultarlo, usa Desactivar."; el de un cliente inactivo no.
- [x] El diálogo de eliminar de una empresa activa muestra "Esta empresa está activa. Si solo quieres ocultarla, usa Desactivar."; el de una inactiva no.
- [x] Eliminar una empresa sin clientes (activos o inactivos) usa el diálogo sencillo sin campo de texto y muestra "Empresa eliminada."
- [x] Eliminar una empresa con clientes muestra "Contando clientes…" con "Eliminar" deshabilitado, y luego "Se eliminarán permanentemente la empresa y sus N clientes (activos e inactivos)…", donde N cuenta clientes activos e inactivos.
- [x] En ese diálogo, "Eliminar" sigue deshabilitado con el campo vacío, con un nombre parcial o con mayúsculas distintas, y se habilita con el nombre exacto (ignorando espacios alrededor).
- [x] Confirmar elimina la empresa y todos sus clientes, y muestra "Empresa eliminada junto con N clientes." (o "…con 1 cliente.").
- [x] Con el seed, eliminar "Empresa interna 01" la quita junto con sus 20 clientes; después `/clients` con "Todas" muestra 20 clientes.
- [x] Eliminar una empresa cliente con clientes la quita junto con exactamente los clientes cuyo `client_company_id` era su id; los demás clientes no cambian.
- [x] Llamar a `deleteInternalCompany` (o `deleteClientCompany`) para una empresa con clientes y un `confirmName` incorrecto devuelve "Escribe el nombre exacto de la empresa para confirmar." y no elimina nada.
- [x] Eliminar un id que ya no existe devuelve "No se encontró el cliente." o "No se encontró la empresa." como toast, sin fallar.
- [x] Después de eliminar una empresa, `/clients` muestra el cambio sin recargar a mano (ambas rutas se revalidan).
- [x] Desactivar una empresa con clientes activos sigue rechazándose con el mensaje de BR-12, como en la spec 04.
- [x] Toda Server Action nueva revisa la sesión y valida el id con Zod en el servidor.
- [x] `npm test` cubre `needsTypedConfirmation`, `isConfirmationMatch`, `deletionWarning` y `companyDeletedMessage` con los casos del paso 2.
- [x] Todo módulo creado o cambiado tiene encabezado TSDoc y toda función, componente, acción y función de dominio exportada tiene comentario TSDoc (excepto `src/components/ui/` copiado y `database.types.ts` generado).
- [x] `docs/business-rules.md`, `docs/product-spec.md`, `docs/database.md`, `docs/ui-ux.md`, `docs/roadmap.md` y sus copias en `docs/es/` están actualizados.

## Decisiones

- **Sí:** eliminación física junto con la desactivación. Desactivar sigue siendo la acción normal; eliminar es la excepción para registros que no deberían existir. **No:** reemplazar la desactivación, que le quitaría sentido al filtro Activas / Inactivas y rompería BR-12.
- **Sí:** "Eliminar" en filas activas e inactivas, con una línea de advertencia en el diálogo cuando la fila está activa. **No:** solo en filas inactivas (desactivar primero), que es más seguro pero agrega un paso que el equipo no quiso.
- **Sí:** eliminar una empresa elimina sus clientes (activos e inactivos), después de mostrar el conteo. **No:** rechazar mientras tenga clientes, que obliga a eliminarlos uno por uno. **No:** para empresas cliente, desvincular a los clientes (`client_company_id = null`) en lugar de eliminarlos; el equipo eligió el mismo comportamiento para ambos tipos de empresa.
- **Sí:** escribir el nombre de la empresa cuando tiene clientes; diálogo sencillo para clientes y para empresas sin clientes. **No:** escribir el nombre para todo, que es fricción donde el daño es una sola fila.
- **Sí:** la cascada corre en una función de Postgres (`rpc`), `security invoker`, en una transacción. **No:** dos llamadas separadas a PostgREST, que pueden dejar los clientes eliminados y la empresa en su lugar si la segunda falla. **No:** `on delete cascade` en las llaves foráneas, que dejaría que cualquier `delete` (consola, código futuro) elimine clientes sin aviso.
- **Sí:** si el número de clientes cambió entre abrir el diálogo y confirmar, la función elimina los clientes que la empresa tenga en ese momento. **No:** rechazar y pedir reintentar, que el equipo consideró innecesario para una herramienta interna con pocos usuarios.
- **Sí:** la acción sigue exigiendo el nombre correcto siempre que la empresa tenga clientes al momento de confirmar, aunque el diálogo no haya mostrado ninguno. Cubre envíos falsificados y una empresa que recibió su primer cliente después de abrir el diálogo. *(Decisión mía; es el único caso en que el usuario eliminaría clientes sin haber visto ninguna advertencia.)*
- **Sí:** el conteo se obtiene al abrir el diálogo, con una Server Action. **No:** agregar una columna de conteo de clientes a las listas de empresas, que cambia dos consultas de lista por un dato que solo necesita el diálogo.
- **Sí:** la coincidencia de la confirmación es exacta y distingue mayúsculas, ignorando espacios alrededor. **No:** ignorar mayúsculas, que debilita la intención de "lee lo que vas a eliminar".
- **Sí:** la pregunta sobre `email_log` se difiere a la spec 06 y queda como pregunta abierta en `database.md`. Hoy ninguna tabla referencia a clientes salvo por las llaves foráneas de empresa.
- **Sí:** un solo `delete-company-dialog.tsx` compartido por ambos catálogos. **No:** dos copias del mismo diálogo.
- **Sí:** "Eliminar" solo en el menú de fila. **No:** una "zona de peligro" en las páginas de edición, que agrega una segunda entrada sin valor extra por ahora.

## Riesgos

| Riesgo | Mitigación |
|---|---|
| Un usuario elimina una empresa y pierde muchos clientes por error | Conteo en el diálogo, nombre escrito obligatorio, advertencia de fila activa y sugerencia de "Desactivar". No hay deshacer; se acepta y el diálogo lo dice |
| La etapa 3 agrega `email_log` con llave foránea a `clients`, y eliminar un cliente con historial empieza a fallar | Pregunta abierta en `database.md`; la spec 06 debe decidir (bloquear, cascada o `set null`) antes de agregar la tabla |
| Las funciones corren con privilegios elevados por error | `security invoker` y `set search_path = ''`; un criterio de aceptación revisa que anon no pueda ejecutarlas |
| Supabase da `execute` a `public` por defecto en funciones nuevas | La migración lo revoca explícitamente de `public` y `anon` |
| El conteo cambia entre abrir el diálogo y confirmar | Aceptado por decisión; la acción sigue exigiendo el nombre escrito si la empresa ahora tiene clientes |

## Lo que **no** está en esta spec

- Comportamiento del historial de envíos (`email_log`) al eliminar.
- Un botón de eliminar en las páginas de edición.
- Eliminación masiva.
- Deshacer, papelera o bitácora.
- Roles o permisos.
- Reasignar clientes antes de eliminar.

Cada una de esas, si llega, va en su propia spec.
