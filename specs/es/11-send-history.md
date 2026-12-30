[English](../11-send-history.md) · **Español**

# SPEC 11 — Historial de envíos

> Traducción de `specs/11-send-history.md`. Si difieren, manda la versión en inglés.

> **Status:** Aprobado
> **Depende de:** SPEC 04, SPEC 08, SPEC 09, SPEC 10
> **Fecha:** 2026-12-30
> **Objetivo:** Mostrar a los usuarios con sesión una pantalla Historial de solo lectura con cada intento de envío de correo, su resultado y la causa de cada fallo en español.

## Por qué existe esta spec

Cierra la Etapa 4 ([roadmap](../../docs/es/roadmap.md)). El registro de envíos existe desde la spec 09, pero hoy un resumen fallido solo se puede ver en Supabase o en Vercel.

**Errores de Resend**, revisados en su [referencia de errores](https://resend.com/docs/api-reference/errors) y en el SDK instalado el 2026-12-30:

- `validation_error` cubre causas distintas: una clave no válida, un destinatario que el remitente de prueba no permite y campos incorrectos. El nombre solo no basta, así que también se lee el mensaje.
- Cuando el SDK no puede llegar a Resend, devuelve `application_error` con el mensaje "Unable to fetch data. The request could not be resolved."

## Alcance

**Incluye:**

- Una pantalla **Historial** en `/history`, con una fila por intento en `email_log`, del más reciente al más antiguo, 25 filas por página.
- Una búsqueda por nombre de cliente, y dos filtros: resultado y tipo de correo.
- La causa de cada intento fallido, en español.
- Un enlace por fila: una felicitación abre la página de felicitación de ese cliente y año, y un resumen abre Cumpleaños en su semana o mes.
- "Historial" en el menú lateral, entre Plantillas y Ajustes.
- Filas de registro falsas en el seed local.
- Actualizaciones a los documentos globales que esta spec cambia, con sus copias en `docs/es/`.

**No incluye (para specs futuras):**

- Un filtro por fecha de envío o por mes.
- Agrupar los intentos de una misma felicitación o resumen.
- Reenviar desde esta pantalla.
- Borrar o exportar el historial.
- Intentos que nunca llegaron a Resend (sin plantilla, sin destinatario, sin clave de API). No escriben fila (specs 09 y 10).
- Si un correo fue entregado, abierto o rebotado.
- La felicitación diaria en el filtro de tipo. `13-daily-greeting` la agrega.

## Modelo de datos

Esta funcionalidad no cambia ninguna tabla, índice, política ni privilegio. Lee `email_log` (specs 09 y 10) como el usuario con sesión, que ya tiene `select`.

### Seed

`supabase/seed.sql` recibe 30 filas falsas en `email_log`, suficientes para dos páginas. Usan los clientes de prueba, `destinatario@example.com` y fechas anteriores a diciembre de 2026. Incluyen:

- Filas `manual`, `weekly` y `monthly`, `sent` y `failed`.
- Una fila fallida por cada causa de la tabla de "Causa de un fallo", y una con un error desconocido.
- Un cumpleaños con un intento fallido seguido de uno exitoso.

### Parámetros de URL

| Parámetro | Valores | Cualquier otro valor |
|---|---|---|
| `q` | Texto del nombre del cliente | Sin búsqueda |
| `result` | `sent`, `failed` | Todos |
| `type` | `manual`, `weekly`, `monthly` | Todos |
| `page` | Número entero positivo | 1; más allá del final, la última página |

`src/lib/list-params.ts` recibe `parseSendResult` y `parseEmailType`, con pruebas.

La búsqueda y los filtros se combinan. Los resúmenes no tienen cliente, así que una búsqueda por nombre nunca los devuelve.

### Funciones de dominio

Puras, en `src/lib/domain/`, con pruebas:

```ts
// send-error.ts
sendErrorMessage(error: string | null): string

// history-entry.ts
type HistoryRow = {
  id: string;
  type: "manual" | "daily" | "weekly" | "monthly";
  status: "sent" | "failed";
  clientId: string | null; clientName: string | null;
  targetDate: string | null; periodStart: string | null;
  recipient: string; error: string | null; sentAt: string;
};
emailTypeLabel(type: HistoryRow["type"]): string
historySubject(row: HistoryRow): { title: string; detail: string | null }
```

`historySubject` indica de qué trataba el correo:

| Tipo | `title` | `detail` |
|---|---|---|
| `manual`, `daily` | "María López" | "Cumpleaños: Martes 5 de enero de 2027" |
| `weekly` | "Del 28 de diciembre de 2026 al 3 de enero de 2027" | `null` |
| `monthly` | "Enero de 2027" | `null` |

Las fechas usan `getPeriod` y `periodTitle` (spec 08).

### Causa de un fallo

`email_log.error` guarda `name: message`. `sendErrorMessage` revisa estas reglas en orden, sin distinguir mayúsculas de minúsculas:

| Error | Texto |
|---|---|
| `validation_error` cuyo mensaje contiene "testing emails" | "El destinatario no es el correo de la cuenta de Resend. Revísalo en Ajustes." |
| `missing_api_key`, `invalid_api_key`, `restricted_api_key`, `suspended_api_key`, o `validation_error` cuyo mensaje contiene "API key" | "La clave de Resend no es válida o no está activa." |
| `daily_quota_exceeded` | "Se alcanzó el límite diario de correos." |
| `monthly_quota_exceeded` | "Se alcanzó el límite mensual de correos." |
| `rate_limit_exceeded` | "Se enviaron demasiados correos al mismo tiempo." |
| `application_error` cuyo mensaje contiene "Unable to fetch data" | "No se pudo conectar con Resend." |
| `application_error`, `internal_server_error`, `service_unavailable` | "Resend tuvo un problema temporal." |
| Cualquier otro, o `null` | "No se pudo identificar la causa." |

El error original se queda en la base de datos. La página nunca lo envía al navegador.

### Acceso a datos

Nuevo en `src/lib/db/email-log.ts`:

```ts
type ListHistoryParams = {
  q: string;
  result: "sent" | "failed" | undefined;
  type: "manual" | "weekly" | "monthly" | undefined;
  page: number;
};
listEmailHistory(params: ListHistoryParams): Promise<{ rows: HistoryRow[]; total: number; page: number }>
```

- Hace join con `clients` para el nombre. Con búsqueda, el join es interno, para que el conteo y las páginas sean correctos.
- El orden es `sent_at` descendente y luego `id`, para que las filas con la misma hora no cambien de página.
- Cuenta primero y limita la página a la última, como `listClients`.
- `escapeLike` pasa de `clients.ts` a `src/lib/db/escape-like.ts`, sin cambio de comportamiento. Las copias en los otros archivos de datos también se reemplazan.

### Enlaces

| Tipo | Texto del enlace | Destino |
|---|---|---|
| `manual`, `daily` | "Ver felicitación" | `buildGreetingHref(clientId, año de targetDate, { view: "day", date: targetDate })` |
| `weekly` | "Ver semana" | `buildBirthdaysHref({ view: "week", date: periodStart })` |
| `monthly` | "Ver mes" | `buildBirthdaysHref({ view: "month", date: periodStart })` |

Son los mismos enlaces que llevan los correos. La página de la felicitación muestra "Volver a Cumpleaños", como hoy.

### Pantalla

- En escritorio, una tabla con las columnas Fecha de envío, Tipo, Contenido, Destinatario y Resultado, más el enlace. En el teléfono, una tarjeta por fila con los mismos datos.
- Contenido muestra `title`, con `detail` debajo.
- Resultado muestra una insignia. Un intento fallido muestra su causa debajo de la insignia.
- Los filtros son un formulario GET con dos selects, para que funcionen sin JavaScript. Cada control conserva a los demás y vuelve a la página 1.
- Se reutilizan `SearchBox` y `PaginationLinks`. Su propiedad `status` pasa a ser opcional, porque esta lista no tiene filas activas o inactivas. Las otras listas no cambian.
- `loading.tsx` muestra esqueletos, como en Clientes.

### Texto de la interfaz (español)

| Dónde | Texto |
|---|---|
| Menú y título de la página | "Historial" |
| Pestaña del navegador | "Historial · InnovaBirthday" |
| Columnas | "Fecha de envío" · "Tipo" · "Contenido" · "Destinatario" · "Resultado" |
| Tipos | "Felicitación manual" · "Felicitación diaria" · "Resumen semanal" · "Resumen mensual" |
| Insignias | "Enviado" · "Fallido" |
| Fecha de envío | "24/12/2026 a las 09:15" (`formatMexicoDateTime`) |
| Filtro de resultado | "Resultado": "Todos" · "Enviados" · "Fallidos" |
| Filtro de tipo | "Tipo de correo": "Todos" · "Felicitación manual" · "Resumen semanal" · "Resumen mensual" |
| Botón del filtro | "Filtrar" |
| Vacío, sin búsqueda ni filtro | "Todavía no hay envíos." |
| Vacío, con búsqueda | "No hay resultados para «texto»." |
| Vacío, solo con filtros | "No hay resultados con estos filtros." |

### Estructura resultante

```
supabase/seed.sql                         + 30 filas falsas de registro
src/
  app/(app)/
    layout.tsx                            + "Historial"
    history/
      page.tsx, loading.tsx
      _components/history-filters.tsx
      _components/history-table.tsx       tabla y tarjetas del teléfono
  components/
    search-box.tsx, pagination-links.tsx  status opcional
  lib/
    list-params.ts                        + parseSendResult, parseEmailType, con pruebas
    domain/
      send-error.ts, history-entry.ts     cada uno con su .test.ts
    db/
      escape-like.ts                      código movido
      email-log.ts                        + listEmailHistory
      clients.ts y otras listas           importan escapeLike
```

## Plan de implementación

1. **Seed.** Agregar las 30 filas. Verificar: `npm run db:reset` funciona y `email_log` tiene 30 filas.
2. **Funciones de dominio y parámetros.** Crear `send-error.ts` e `history-entry.ts`, y agregar los dos parsers, con pruebas. Las pruebas cubren cada fila de la tabla de causas, un error sin `:`, `null`, los cuatro tipos, una semana que cruza dos años, y parámetros repetidos o desconocidos. Verificar: `npm test` pasa.
3. **Acceso a datos.** Mover `escapeLike` y crear `listEmailHistory`. Verificar: `npm run typecheck` pasa, y la búsqueda en Clientes funciona como antes.
4. **Pantalla.** Crear la página, su tabla, sus tarjetas y su estado de carga, con paginación, y agregar el enlace del menú. Hacer opcional `status` en los controles compartidos. Verificar: las 30 filas del seed aparecen en dos páginas, de la más reciente a la más antigua, y cada enlace abre su destino.
5. **Búsqueda y filtros.** Agregar `SearchBox`, `history-filters.tsx` y los mensajes de vacío. Verificar: combinar una búsqueda y ambos filtros, y cambiar de página sin perderlos.
6. **Documentación.** Actualizar cada documento y su copia en `docs/es/`, subiendo la versión y agregando una línea en "Cambios":
    - `docs/product-spec.md`: la Etapa 4 pasa a Definida, y se quita su línea "Por detallar".
    - `docs/ui-ux.md`: la fila de Historial del §2; en el §3, la causa de un fallo en español y las insignias "Enviado" / "Fallido".
    - `docs/architecture.md`: los archivos nuevos del §3, y la Etapa 4 en el §7.
    - `docs/emails.md`: la fila del registro dice que Historial muestra los intentos.
    - `docs/roadmap.md`: la Etapa 4 como Definida y el estado de esta spec.

    `docs/database.md` y `docs/business-rules.md` no cambian. Verificar: las copias en español coinciden con las versiones en inglés.

## Criterios de aceptación

- [ ] `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` pasan localmente, y el workflow de CI pasa en el pull request.
- [x] `npm run db:reset` carga las 30 filas falsas sin errores.
- [x] "Historial" aparece en el menú entre "Plantillas" y "Ajustes", y abre `/history`.
- [x] Sin sesión, `/history` redirige a `/login`.
- [x] La lista muestra una fila por intento, de la más reciente a la más antigua, con 25 filas en la primera página y 5 en la segunda.
- [x] Cada fila muestra la fecha y hora de envío en México, el tipo, el contenido, el destinatario y el resultado.
- [x] Un cumpleaños con un intento fallido y uno exitoso aparece como dos filas.
- [x] Cada fila de la tabla de causas pasa como prueba unitaria.
- [x] Una fila fallida muestra su causa en español, y el HTML de la página no contiene el error original.
- [x] Buscar un nombre de cliente muestra solo los intentos de los clientes que coinciden, y ningún resumen.
- [x] Buscar `%` o `_` encuentra esos caracteres de forma literal.
- [x] Los filtros de resultado y de tipo funcionan solos, juntos y con una búsqueda. Cambiar de página los conserva.
- [x] Un `result` o `type` desconocido en la URL se ignora, y una página más allá del final muestra la última.
- [x] Cada uno de los tres mensajes de vacío aparece en su caso.
- [x] "Ver felicitación" abre la felicitación de ese cliente en el año del cumpleaños. "Ver semana" y "Ver mes" abren Cumpleaños en ese periodo.
- [ ] Un envío manual nuevo aparece primero al volver a abrir Historial.
- [x] La pantalla no tiene ningún control que escriba, reenvíe o borre.
- [x] En un ancho de teléfono, la lista muestra tarjetas y no tiene desplazamiento horizontal.
- [x] La búsqueda, el filtro de estado y la paginación siguen funcionando igual en Clientes, Plantillas y ambas listas de empresas.
- [x] Cada módulo creado o cambiado, y cada símbolo exportado, tiene su comentario TSDoc.
- [x] Los documentos del paso 6 y sus copias en `docs/es/` están actualizados.

## Decisiones

Los puntos marcados *(decisión mía)* no se preguntaron durante la definición y conviene revisarlos al revisar esta spec.

- **Sí:** búsqueda por cliente, y filtros por resultado y tipo. **No:** un filtro por mes de envío, que se puede agregar cuando crezca el historial.
- **Sí:** la causa de un fallo en español. **No:** mostrar el texto de Resend, que rompe la regla de "sin detalle técnico" de [ui-ux.md](../../docs/es/ui-ux.md). **No:** solo "Fallido", que llevaría al usuario a Supabase.
- **Sí:** un enlace según el tipo de correo. **No:** una pantalla sin enlaces, porque una felicitación fallida se reenvía desde su página.
- **Sí:** una fila por intento. **No:** agruparlas, lo que necesita una vista o una función en la base de datos.
- **Sí:** solo intentos que llegaron a Resend, como decidieron las specs 09 y 10. *(decisión mía)*
- **Sí:** las insignias dicen "Enviado" y "Fallido", para un correo. Cumpleaños mantiene "Enviada" y "Envío fallido", para una felicitación. *(decisión mía)*
- **Sí:** el parámetro es `result`, no `status`, que en las otras listas significa activo o inactivo. *(decisión mía)*
- **Sí:** el enlace de la felicitación vuelve a Cumpleaños, como el enlace del correo. **No:** un nuevo enlace "Volver a Historial"; el botón atrás del navegador conserva la búsqueda y los filtros. *(decisión mía)*
- **No:** un índice en `sent_at`. El registro crece unas pocas filas al día, y un índice se puede agregar después. *(decisión mía)*
- **Sí:** filas falsas en el seed, para revisar páginas, filtros y causas sin enviar correos. *(decisión mía)*

## Riesgos

| Riesgo | Mitigación |
|---|---|
| Resend cambia un nombre o un mensaje, y la causa deja de reconocerse | Aparece el texto general, y el error original se queda en la base de datos |
| El usuario espera ver una felicitación que falló por no tener plantilla | Cumpleaños muestra "Sin plantilla" y "Sin textos", que es donde se corrige |
| Borrar un cliente borra sus filas, así que el historial no es un registro completo | Aceptado en la spec 09; los diálogos de borrado lo dicen |
| La felicitación de una fila antigua ahora se ve distinta, porque cambió la plantilla o el nombre | Aceptado: la imagen se genera cada vez y no se guarda (spec 07) |

## Qué **no** está en esta spec

- Un filtro por fecha, o intentos agrupados.
- Reenviar, borrar o exportar desde Historial.
- Registrar intentos que nunca llegaron a Resend.
- Seguimiento de entrega, apertura o rebote.
- La felicitación diaria en sí, o su opción en el filtro de tipo.

Cada una de esas, si se incorpora, va en su propia spec.
