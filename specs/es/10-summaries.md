[English](../10-summaries.md) · **Español**

# SPEC 10 — Resúmenes semanal y mensual

> Traducción de `specs/10-summaries.md`. Si difieren, manda la versión en inglés.

> **Status:** Implementado
> **Depende de:** SPEC 06, SPEC 08, SPEC 09
> **Fecha:** 2026-12-28
> **Objetivo:** Enviar por correo al destinatario interno un resumen semanal cada lunes y un resumen mensual el día 1, automáticamente a las 11:00 hora de México y sin duplicados.

## Por qué existe esta spec

Abre la Etapa 4 ([roadmap](../../docs/es/roadmap.md)) y alcanza el hito M4: los resúmenes llegan sin que nadie los pida. También crea la tarea programada diaria que reutiliza la felicitación automática en la Etapa 6.

El roadmap planeaba una sola spec, `10-summaries-history`. Se divide en dos: esta tiene los resúmenes, y `11-send-history` tiene la pantalla Historial. Cada una se puede probar y revisar por separado.

**Datos de Vercel**, revisados en su documentación el 2026-12-28:

- Cron Jobs es "a legacy feature and will be migrated to Schedules in the future" (una función heredada que se migrará a Schedules). No hay fecha de retiro publicada ([fuente](https://vercel.com/docs/schedules/cron-jobs)).
- Vercel Schedules está en beta en todos los planes, y sus límites pueden cambiar ([fuente](https://vercel.com/docs/schedules), [límites](https://vercel.com/docs/schedules/limits)).
- Una tarea acepta una zona horaria IANA. En Hobby, la ejecución empieza dentro de los 15 minutos posteriores a su hora. En Pro, el valor por defecto es 1 minuto ([fuente](https://vercel.com/docs/schedules/configuration)).
- Una ejecución fallida de una ruta no se reintenta, y es posible una entrega duplicada ([fuente](https://vercel.com/docs/schedules/concepts)).
- Con `CRON_SECRET` definido, la petición lleva `Authorization: Bearer <CRON_SECRET>`. El valor se toma al desplegar la app ([fuente](https://vercel.com/docs/schedules/handle-runs)).

## Requisitos previos

- **La spec 09 en `main`.** Esta spec se construye sobre su registro de envíos, su destinatario y su módulo de Resend.
- **`CRON_SECRET` en Vercel**, una cadena aleatoria de al menos 16 caracteres, agregada antes del despliegue. Sin ella la app funciona, pero se rechaza cada ejecución programada.
- **Resend configurado** (`RESEND_API_KEY` y el destinatario en Ajustes). Lo necesitan los criterios de aceptación marcados con **(Resend)**.
- **Un despliegue de producción.** Los criterios marcados con **(Producción)** solo se pueden comprobar ahí.

## Alcance

**Incluye:**

- Una tarea programada de Vercel, todos los días a las 11:00 America/Mexico_City, que llama a `GET /api/cron/daily`.
- La ruta, protegida con `CRON_SECRET`, que decide según la fecha de hoy en México qué resúmenes tocan.
- El resumen semanal (E3): los cumpleaños de lunes a domingo, con la empresa interna, la empresa cliente, si la felicitación ya se envió, y los avisos "Sin plantilla" y "Sin textos".
- El resumen mensual (E4): el total del mes, y cada semana desglosada por empresa interna, con el nombre y el cumpleaños de cada cliente.
- Un nuevo intento en los dos días siguientes cuando un resumen no tiene un envío exitoso: el semanal hasta el miércoles, el mensual hasta el día 3.
- Una fila en `email_log` por cada intento que llega a Resend, con `period_start`, y un índice único contra duplicados.
- Una variable de entorno, `CRON_SECRET`.
- Actualización de los documentos globales que cambia esta spec, con sus copias en `docs/es/`.

**Fuera de alcance (para specs futuras):**

- La pantalla Historial (`11-send-history`).
- El calendario de feriados (`12-holidays`) y la felicitación diaria (`13-daily-greeting`).
- Un botón en la app para enviar un resumen, o para repetirlo.
- Cambiar el día o la hora de los resúmenes desde Ajustes, o apagarlos.
- Otros destinatarios, o un destinatario distinto por resumen.
- Imágenes de felicitación dentro de los resúmenes.
- Un aviso cuando un resumen falla después de su último intento.

## Modelo de datos

### Migración `supabase/migrations/<timestamp>_email_log_summaries.sql`

El timestamp debe ser posterior a `20261224120000_email_log_settings.sql`.

```sql
alter table email_log
  add column period_start date,             -- weekly (lunes) y monthly (día 1)
  add constraint email_log_period_check
    check (type not in ('weekly','monthly') or period_start is not null);

create unique index email_log_summary_uniq
  on email_log (type, period_start)
  where type in ('weekly','monthly') and status = 'sent';

-- La tarea programada no tiene sesión de usuario, así que lee con el service role.
grant select on public.clients, public.internal_companies,
  public.client_companies, public.templates to service_role;
```

- Las políticas no cambian. `authenticated` sigue solo leyendo `email_log`, y `anon` sigue sin nada.
- El índice no limita los intentos fallidos, así que cada uno conserva su fila.

### Variable de entorno

| Variable | Obligatoria | Uso |
|---|---|---|
| `CRON_SECRET` | No | Autoriza la tarea programada. Al menos 16 caracteres cuando existe. Sin ella, o vacía, la ruta responde 401 a todos |

`src/lib/env.ts` la valida. `.env.example`, los dos README y `ci.yml` (con un valor de relleno) la incluyen.

### Programación

`vercel.json`, un archivo nuevo en la raíz:

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "schedules": {
    "daily": {
      "schedule": "0 11 * * *",
      "timezone": "America/Mexico_City",
      "path": "/api/cron/daily",
      "requestMethod": "GET"
    }
  }
}
```

No define `jitter`, así que cada plan usa su valor por defecto. El archivo no debe tener una entrada `crons`, o la ruta se ejecutaría dos veces.

### Funciones de dominio

Puras, en `src/lib/domain/`, con pruebas:

```ts
// summary-schedule.ts
type SummaryType = "weekly" | "monthly";
type DueSummary = { type: SummaryType; period: BirthdayPeriod };
dueSummaries(today: string): DueSummary[]              // primero el mensual

// birthday-period.ts (se agrega)
weeksOfMonth(month: BirthdayPeriod): BirthdayPeriod[]  // de lunes a domingo, recortadas al mes

// birthday-labels.ts (se agrega)
shortWeekTitle(period: BirthdayPeriod): string         // "Del 4 al 10 de enero" · "1 de agosto"

// birthday-days.ts
type BirthdayEntry = {
  id: string; fullName: string; internalCompany: string; clientCompany: string | null;
  send: "sent" | "failed" | null; warning: "no-template" | "no-texts" | null;
};
type BirthdayDay = { date: string; clients: BirthdayEntry[] };
buildBirthdayDays({ clients, period, templates, sends }): BirthdayDay[]

// monthly-breakdown.ts
type MonthWeek = { period: BirthdayPeriod; total: number;
  companies: { name: string; clients: { fullName: string; date: string }[] }[] };
type MonthBreakdown = { total: number; weeks: MonthWeek[] };
breakdownByWeek(days: { date: string; clients: { fullName: string; internalCompany: string }[] }[],
  month: BirthdayPeriod): MonthBreakdown
```

- El resumen semanal toca de lunes a miércoles. Su periodo es la semana de calendario completa, aunque se envíe tarde.
- El resumen mensual toca los días 1, 2 y 3. Su periodo es el mes completo.
- `weeksOfMonth` para enero de 2027 devuelve 1–3, 4–10, 11–17, 18–24 y 25–31. Las semanas siempre suman el total del mes.
- `buildBirthdayDays` toma el código que hoy está dentro de `birthdays/page.tsx`. La página y el resumen semanal lo usan los dos, así que nunca pueden diferir.
- `breakdownByWeek` incluye las semanas sin cumpleaños, con total 0. Dentro de una semana lista solo las empresas con cumpleaños, por nombre. Dentro de una empresa, los clientes van por fecha y después por nombre.
- Los cumpleaños siguen [BR-04](../../docs/es/business-rules.md#br-04-fecha-objetivo-del-cumpleaños), [BR-05](../../docs/es/business-rules.md#br-05-29-de-febrero) y [BR-11](../../docs/es/business-rules.md#br-11-solo-clientes-activos).

Ejemplos de `dueSummaries`, que se convierten en pruebas:

| Hoy | Día | Toca |
|---|---|---|
| 2026-12-28 | Lunes | Semanal 2026-12-28 |
| 2026-12-30 | Miércoles | Semanal 2026-12-28 |
| 2026-12-31 | Jueves | Nada |
| 2027-01-01 | Viernes | Mensual 2027-01-01 |
| 2027-01-03 | Domingo | Mensual 2027-01-01 |
| 2027-02-01 | Lunes | Mensual 2027-02-01 y semanal 2027-02-01 |
| 2027-02-04 | Jueves | Nada |

### Acceso a datos

Estas funciones hoy leen con la sesión del usuario. Cada una recibe un último parámetro opcional, un cliente de Supabase. Sin él, siguen usando la sesión.

- `listBirthdayClients` en `clients.ts`
- `listAllActiveTemplates` en `templates.ts`
- `listGreetingSends` en `email-log.ts`
- `getNotifyEmail` en `settings.ts`

La tarea programada pasa el cliente de `createSupabaseAdminClient()`. Nueva en `email-log.ts`:

```ts
hasSentSummary(type: SummaryType, periodStart: string): Promise<boolean>   // service role
```

### Correos

`src/lib/email/summary-email.ts`, puro, con pruebas:

```ts
buildWeeklySummaryEmail({ period, days, url }): { subject: string; html: string; text: string }
buildMonthlySummaryEmail({ period, breakdown, url }): { subject: string; html: string; text: string }
```

Dos piezas de la spec 09 se mueven para que todos los correos las compartan, sin cambiar su comportamiento:

- `escapeHtml` pasa de `greeting-email.ts` a `src/lib/email/html.ts`.
- El SHA-256 de un mensaje pasa de la acción de la felicitación a `hashMessage(message)` en `src/lib/email/message-hash.ts`.

**Semanal, versión de texto:**

```
Asunto: Resumen semanal de cumpleaños · Del 4 al 10 de enero de 2027

3 cumpleaños esta semana.

Martes 5 de enero
- María López · Empresa interna 01 · Empresa cliente 03 · Enviada
- Juan Pérez · Empresa interna 02 · Sin plantilla

Sábado 9 de enero
- Ana Ruiz · Empresa interna 01

Ver en InnovaBirthday: <link>
```

La versión HTML es una tabla con las columnas Fecha, Cliente, Empresa interna, Empresa cliente y Avisos. Solo aparecen los días con cumpleaños.

**Mensual, versión de texto:**

```
Asunto: Resumen mensual de cumpleaños · Enero de 2027

12 cumpleaños este mes.

Del 1 al 3 de enero: 0

Del 4 al 10 de enero: 3
Empresa interna 01: 2
- María López · Martes 5 de enero
- Ana Ruiz · Sábado 9 de enero
Empresa interna 02: 1
- Juan Pérez · Martes 5 de enero
...

Ver en InnovaBirthday: <link>
```

La versión HTML es una tabla con las columnas Empresa interna, Cliente y Fecha. Cada semana empieza con una fila que tiene sus fechas y su total, seguida de una fila por cliente.

- Solo el resumen semanal lleva avisos. Son "Enviada", "Envío fallido", "Sin plantilla" y "Sin textos", con las mismas palabras y las mismas reglas que la lista de Cumpleaños.
- El enlace es `APP_URL` más `buildBirthdaysHref`, con la vista de semana o de mes y el primer día del periodo.
- Todos los valores se escapan en el HTML. Los correos no llevan adjuntos, ni el correo, teléfono, edad o año de nacimiento de los clientes.

### Tarea programada

`src/app/api/cron/daily/route.ts` exporta `GET`:

1. Comparar la cabecera `Authorization` con `CRON_SECRET` en tiempo constante. Si no coincide, o no hay secreto, responder 401 sin detalles.
2. Tomar la fecha de hoy con `todayInMexico()`.
3. Llamar a `sendDueSummaries(today)` y responder sus resultados como JSON.

`src/proxy.ts` deja pasar `/api/cron/` antes de leer la sesión, porque la petición no tiene ninguna. Sin esto, la tarea recibiría una redirección a `/login`.

Con `next dev`, la ruta también acepta `?date=YYYY-MM-DD` para probar otro día. Cualquier build de producción, incluidos los previews, lo ignora.

`src/lib/summaries.ts`, solo de servidor:

```ts
type SummaryOutcome = "sent" | "already-sent" | "no-birthdays" | "no-recipient"
  | "not-configured" | "failed" | "not-logged";
type SummaryResult = { type: SummaryType; periodStart: string; outcome: SummaryOutcome };
sendDueSummaries(today: string): Promise<SummaryResult[]>
```

Para cada resumen que toca, en este orden:

1. Si ya se envió, terminar con `already-sent`.
2. Cargar los cumpleaños del periodo. Si no hay, terminar con `no-birthdays`.
3. Sin destinatario, terminar con `no-recipient`. Sin clave de API, terminar con `not-configured`.
4. Construir el correo y enviarlo.
5. Escribir una fila en `email_log`, `sent` o `failed`, con `period_start` y sin cliente.

- Un error inesperado da `failed` para ese resumen, y el otro se procesa de todos modos.
- La respuesta es 200 cuando todos los resultados son `sent`, `already-sent` o `no-birthdays`, o cuando no toca nada. Cualquier otro resultado da 500, para que Vercel muestre la ejecución como error.
- La respuesta JSON y el registro del servidor llevan el tipo, el periodo y el resultado. Nunca llevan nombres ni correos.

**Clave de idempotencia.** `<type>/<periodStart>/<hash>`, donde `hash` es `hashMessage(message)`. Dos entregas al mismo tiempo producen la misma clave, y Resend envía un solo correo. La segunda fila viola entonces el índice único (error `23505`), lo que cuenta como `already-sent`. Cualquier otro fallo al escribir la fila después de un envío exitoso es `not-logged`.

### Estructura resultante

```
vercel.json                                 la tarea diaria
.env.example, README.md, README.es.md       + CRON_SECRET
.github/workflows/ci.yml                    + valor de relleno
supabase/migrations/<timestamp>_email_log_summaries.sql
src/
  proxy.ts                                  deja pasar /api/cron/
  app/
    api/cron/daily/route.ts, route.test.ts
    (app)/birthdays/page.tsx                usa buildBirthdayDays
    (app)/clients/[id]/greeting/actions.ts  usa hashMessage
  lib/
    env.ts                                  + CRON_SECRET
    summaries.ts, summaries.test.ts
    domain/
      summary-schedule.ts, birthday-days.ts, monthly-breakdown.ts   cada uno con su .test.ts
      birthday-period.ts, birthday-labels.ts                    cambian, con sus pruebas
    email/
      summary-email.ts, summary-email.test.ts
      html.ts, message-hash.ts              código movido
      greeting-email.ts                     importa escapeHtml
    db/
      clients.ts, templates.ts, settings.ts parámetro de cliente opcional
      email-log.ts                          lo mismo, + hasSentSummary
      database.types.ts                     regenerado
```

## Plan de implementación

1. **Migración y tipos.** Crear la migración y ejecutar `npm run db:types`. Comprobar: `npm run db:reset` la aplica. Una fila `weekly` sin `period_start` se rechaza, y también una segunda fila `sent` del mismo tipo y periodo. Una segunda fila `failed` se acepta.
2. **Fechas y etiquetas.** Crear `summary-schedule.ts`, y agregar `weeksOfMonth` y `shortWeekTitle`, con pruebas. Las pruebas cubren la tabla de `dueSummaries`, enero de 2027 (5 semanas), febrero de 2027 (4 semanas completas) y agosto de 2027 (6 semanas, la primera de un solo día). Comprobar: `npm test` pasa.
3. **Lista de cumpleaños compartida.** Crear `birthday-days.ts` con pruebas, y usarlo en `birthdays/page.tsx`. Comprobar: la pantalla Cumpleaños muestra los mismos clientes e insignias que antes en sus tres vistas.
4. **Desglose mensual.** Crear `monthly-breakdown.ts` con pruebas. Las pruebas cubren una semana sin cumpleaños, dos empresas en una semana, el orden de los clientes, y que las semanas suman el total. Comprobar: `npm test` pasa.
5. **Correos.** Mover `escapeHtml` y `hashMessage`, y crear `summary-email.ts` con pruebas. Las pruebas cubren los dos asuntos, un cliente sin empresa cliente, cada aviso, y un nombre con `<` y `&`. Comprobar: `npm test` pasa, con las pruebas de la spec 09 sin cambios.
6. **Acceso a datos.** Agregar el parámetro de cliente opcional a las cuatro funciones, y `hasSentSummary`. Comprobar: `npm run typecheck` pasa, y Cumpleaños, Ajustes y la página de felicitación funcionan como antes.
7. **Resúmenes.** Crear `summaries.ts` con pruebas que simulan los datos y Resend. Las pruebas cubren cada resultado, que el fallo de un resumen no detiene al otro, y la clave de idempotencia. Comprobar: `npm test` pasa.
8. **Ruta y secreto.** Agregar `CRON_SECRET` a `env.ts`, `.env.example`, los dos README y `ci.yml`. Crear la ruta con sus pruebas, y la excepción en `proxy.ts`. Comprobar, con `npm run dev` y `curl`: sin la cabecera responde 401. Con ella, `?date=2026-12-28` envía el resumen semanal, y la segunda llamada responde `already-sent`.
9. **Programación.** Crear `vercel.json`. Comprobar: `npm run build` pasa y el archivo no tiene una entrada `crons`. Después del despliegue de producción, la tarea `daily` aparece en Vercel, en Observability > Schedules.
10. **Documentación.** Actualizar cada documento y su copia en `docs/es/`, subiendo la versión y agregando una línea de "Cambios":
    - `docs/product-spec.md`: la Etapa 4 registra lo que decide esta spec, y que se divide en dos specs. En §6, los resúmenes tienen dos intentos más.
    - `docs/business-rules.md`: BR-09 y BR-10, con el contenido, las semanas recortadas, los intentos adicionales y la tabla de `dueSummaries`.
    - `docs/emails.md`: E3 y E4 con su contenido y su clave de idempotencia, y la hora programada con su margen.
    - `docs/database.md`: `period_start` y su índice tal como se crearon, y los permisos de lectura de `service_role`.
    - `docs/architecture.md`: Vercel Schedules reemplaza a Vercel Cron en §1, §2, §4, §5 y §8; las carpetas de §3; el uso más amplio del service role; la excepción `/api/cron/` en el proxy.
    - `docs/roadmap.md`: la Etapa 4 tiene `10-summaries` y `11-send-history`; las specs planeadas después suben un número (`12-holidays`, `13-daily-greeting`, `14-import`). El formato de los correos ya no bloquea la etapa.
    - `CLAUDE.md`: la línea del stack dice Vercel Schedules. Este archivo no tiene copia.

    Comprobar: las copias en español coinciden con las versiones en inglés, y ninguna spec planeada conserva su número anterior fuera de las líneas de "Cambios".

## Criterios de aceptación

- [ ] `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` pasan en local, y el flujo de CI pasa en el pull request.
- [x] `npm run db:reset` aplica la migración sin errores.
- [x] La base de datos rechaza una segunda fila `sent` con el mismo tipo de resumen y `period_start`.
- [x] `GET /api/cron/daily` responde 401 sin la cabecera, con un secreto incorrecto, y cuando `CRON_SECRET` no está definido. Nunca redirige a `/login`.
- [x] La app arranca sin `CRON_SECRET`, y falla nombrando la variable cuando tiene menos de 16 caracteres.
- [x] Cada fila de la tabla de `dueSummaries` pasa como prueba unitaria.
- [x] **(Resend)** Con `?date=2026-12-28`, llega el resumen semanal con los cumpleaños del 28 de diciembre al 3 de enero, los mismos clientes y avisos que muestra Cumpleaños para esa semana.
- [x] **(Resend)** Con `?date=2027-01-01`, llega el resumen mensual con el total de enero de 2027 y cinco semanas que lo suman.
- [x] **(Resend)** Con `?date=2027-02-01`, llegan dos correos separados.
- [x] El resumen semanal marca "Enviada" en un cumpleaños cuya felicitación ya se envió, y "Sin plantilla" o "Sin textos" en una felicitación que no se puede hacer.
- [x] El resumen mensual lista a cada cliente del mes una vez, con nombre y cumpleaños, dentro de su semana y su empresa interna.
- [x] Ningún resumen muestra el correo, teléfono, edad o año de nacimiento de un cliente.
- [x] Los clientes inactivos no aparecen en ningún resumen.
- [x] Una segunda llamada para el mismo periodo no envía nada y responde `already-sent`.
- [x] Después de un lunes fallido, una llamada con la fecha del martes o del miércoles envía el resumen de esa misma semana. Con la fecha del jueves no envía nada.
- [x] Un periodo sin cumpleaños no envía nada, no escribe ninguna fila y responde 200.
- [x] Sin destinatario o sin `RESEND_API_KEY`, la ruta responde 500 con `no-recipient` o `not-configured`, y no escribe ninguna fila.
- [x] Cada intento que llega a Resend escribe una fila con su tipo y `period_start`, `sent` con su `provider_id` o `failed` con su `error`.
- [x] Cuando falla uno de dos resúmenes que tocan, el otro se envía de todos modos (prueba unitaria).
- [x] Un build de producción ignora `?date=`.
- [x] La respuesta JSON y el registro del servidor no contienen nombres ni correos.
- [x] **(Resend)** El enlace de cada correo abre Cumpleaños en la misma semana o mes cuando hay sesión.
- [ ] **(Producción)** La tarea `daily` aparece en Vercel como activa, a las 11:00 America/Mexico_City.
- [ ] **(Producción)** Ejecutar la tarea a mano desde Vercel responde 200, no 401 ni una redirección.
- [ ] **(Producción)** Un resumen llega solo un lunes o un día 1, entre las 11:00 y las 11:15 hora de México.
- [x] La pantalla Cumpleaños, Ajustes y el envío manual funcionan como antes.
- [x] Cada módulo creado o cambiado y cada símbolo exportado tiene su comentario TSDoc (`database.types.ts` excluido).
- [x] Los documentos del paso 10 y sus copias en `docs/es/` están actualizados.

## Decisiones

Los puntos marcados con *(decisión mía)* no se preguntaron durante la definición y conviene revisarlos al leer esta spec.

- **Sí:** dividir la Etapa 4 en los resúmenes (esta spec) y la pantalla Historial (`11-send-history`). **No:** una sola spec con una tarea programada, dos correos, una migración y una pantalla.
- **Sí:** Vercel Schedules, aunque está en beta. Reemplaza a Cron Jobs, acepta la zona horaria de México, y en Hobby su margen es de 15 minutos en lugar de una hora. **No:** Cron Jobs, que Vercel llama heredado.
- **Sí:** la empresa cliente y los avisos de plantilla en el resumen semanal, para corregir una plantilla faltante antes del cumpleaños. **No:** el correo y el teléfono del cliente, que ya van en el correo de la felicitación.
- **Sí:** el resumen mensual por semana, empresa interna y nombre del cliente, para planear todo el mes con un solo correo. **No:** solo los conteos, que era la primera versión de esta spec.
- **Sí:** el cumpleaños junto a cada nombre en el resumen mensual. *(decisión mía)*
- **No:** la empresa cliente y los avisos en el resumen mensual. Llegan cada lunes, y los avisos ya no estarían al día a fin de mes. *(decisión mía)*
- **Sí:** semanas recortadas al mes, para que sumen el total. **No:** semanas completas, que contarían días de otro mes.
- **Sí:** dos intentos más, en los dos días siguientes. **No:** intentarlo durante todo el periodo, cuando el resumen ya no sirve. **No:** un solo intento, porque Vercel no reintenta.
- **Sí:** los cumpleaños ya felicitados aparecen con "Enviada". **No:** ocultarlos, porque el resumen no coincidiría con la pantalla.
- **Sí:** solo envío automático. **No:** un botón en la app, porque Cumpleaños ya muestra la misma información.
- **Sí:** "Envío fallido" también aparece en el resumen semanal, como en la lista de Cumpleaños. *(decisión mía)*
- **Sí:** una sola tarea diaria que decide qué enviar, como dice la arquitectura. **No:** una tarea por resumen, que no podría hacer los intentos adicionales y dejaría a la Etapa 6 con una tercera. *(decisión mía)*
- **Sí:** las 11:00, hora de México, para todos los correos automáticos, incluida la felicitación diaria de la Etapa 6. Se cambió el 2026-12-30, después de la aprobación, a petición del usuario. **No:** las 8:00, la primera versión de esta spec.
- **Sí:** `CRON_SECRET` es opcional, para que si falta se detengan solo los resúmenes y no toda la app. Las ejecuciones fallidas se ven en Vercel. *(decisión mía)*
- **Sí:** la tarea lee con el service role, porque no tiene sesión de usuario. Recibe solo `select` en las cuatro tablas. **No:** un usuario técnico con contraseña. *(decisión mía)*
- **Sí:** las cuatro consultas existentes aceptan un cliente de Supabase. **No:** copias de ellas para la tarea, que podrían empezar a diferir. *(decisión mía)*
- **Sí:** la falta de destinatario o de clave de API responde 500, para que la ejecución aparezca como error. No se escribe ninguna fila, porque nada llegó a Resend, como en la spec 09. *(decisión mía)*
- **Sí:** `?date=` solo con `next dev`, para comprobar cualquier día sin esperarlo. *(decisión mía)*

## Riesgos

| Riesgo | Mitigación |
|---|---|
| Vercel cambia Schedules mientras está en beta | La ruta es un `GET` simple con un secreto. Volver a Cron Jobs cambia solo `vercel.json`, con `0 17 * * *` en UTC |
| La ruta queda detrás de Deployment Protection de Vercel, cuyo efecto sobre las tareas no está documentado | Un criterio de aceptación ejecuta la tarea a mano en producción |
| `CRON_SECRET` se cambia en Vercel sin un despliegue nuevo, así que se sigue usando el valor anterior | Los dos README dicen que necesita un despliegue nuevo |
| Los tres intentos fallan y nadie se da cuenta | Las filas fallidas quedan en `email_log`, y Vercel muestra las ejecuciones como errores; `11-send-history` las mostrará en la app |
| El correo se envió pero la fila no se escribió, así que se envía otra vez al día siguiente | Aceptado: un resumen repetido no hace daño; el resultado `not-logged` responde 500 |
| No hay cumpleaños el lunes, y el lunes o el martes se agrega un cliente de esa semana, así que el resumen llega tarde | Aceptado: es información correcta, y llega una sola vez |
| El primer despliegue cae en martes, miércoles, o día 2 o 3 | Aceptado: el resumen de ese periodo se envía la próxima vez que la tarea corra dentro de sus días |
| Más de 1000 clientes comparten los meses de nacimiento de un periodo | La consulta lanza un error en lugar de omitir clientes; la ejecución aparece como error |
| El enlace pide iniciar sesión y después abre la semana actual | Aceptado: el inicio de sesión siempre lleva a la página de inicio (spec 01) |

## Qué **no** está en esta spec

- La pantalla Historial.
- Feriados, días hábiles o la felicitación diaria.
- Un botón para enviar o repetir un resumen.
- Configurar el día, la hora o el destinatario de cada resumen.
- Imágenes o datos de contacto en los resúmenes.
- Avisos cuando un resumen falla.

Cada una de esas cosas, si llega, va en su propia spec.
