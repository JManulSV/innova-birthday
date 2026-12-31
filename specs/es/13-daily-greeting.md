# SPEC 13 — Felicitación diaria

> **Status:** Aprobado
> **Depends on:** SPEC 07, SPEC 09, SPEC 10, SPEC 11, SPEC 12
> **Date:** 2026-12-31
> **Objective:** Enviar al destinatario interno, automáticamente cada día hábil, las imágenes de felicitación de los cumpleaños cubiertos que no se han enviado, con una segunda corrida por la tarde.

## Por qué existe este spec

Cierra la Etapa 6 ([roadmap](../../docs/es/roadmap.md)) y alcanza el hito M5: las felicitaciones llegan sin que nadie las pida.

También resuelve la pregunta abierta de la etapa, qué hacer cuando una corrida falla: una segunda corrida el mismo día, a las 15:00.

**Límites**, consultados en la documentación de Vercel y Resend el 2026-12-31:

- En Hobby, un horario puede correr como máximo una vez cada 15 minutos, y su expresión admite comas, así que `0 11,15 * * *` es válida ([límites](https://vercel.com/docs/schedules/limits), [configuración](https://vercel.com/docs/schedules/configuration)).
- Una función en Hobby corre 300 segundos como máximo, con 2 GB de memoria ([fuente](https://vercel.com/docs/functions/limitations)).
- Un correo puede pesar 40 MB, medidos después de codificar los adjuntos en Base64 ([fuente](https://resend.com/docs/api-reference/emails/send-email)).
- Una llave de idempotencia repetida con el mismo contenido no vuelve a enviar durante 24 horas tras un envío exitoso. La documentación no dice qué pasa tras uno fallido ([fuente](https://resend.com/docs/dashboard/emails/idempotency-keys)).

## Requisitos previos

- **Specs 10, 11 y 12 en `main`**, con `CRON_SECRET`, Resend y el destinatario configurados.
- Los criterios marcados **(Resend)** necesitan una clave real, y los marcados **(Producción)** un despliegue de producción.

## Alcance

**Incluye:**

- Una segunda corrida diaria: el horario llama a `GET /api/cron/daily` a las 11:00 y a las 15:00 hora de México.
- La felicitación diaria (E2), solo en días hábiles ([BR-01](../../docs/es/business-rules.md)), para las fechas de BR-03.
- Un correo con todas las imágenes pendientes adjuntas y, por cada cliente, los mismos datos y enlace que la felicitación manual.
- Una lista de las felicitaciones que no se pudieron generar, con el motivo (BR-08). Se envía aunque no se haya generado ninguna imagen.
- Varios correos numerados cuando los adjuntos pesan demasiado para uno.
- Una fila en `email_log` por cliente e intento, con `type = 'daily'`, y un índice único contra duplicados.
- Historial: el filtro "Felicitación diaria" y la causa de una felicitación que no se pudo generar.
- Actualización de los documentos globales que este spec cambia, con sus copias en `docs/es/`.

**Fuera de alcance (para specs futuros):**

- Recuperar un día en el que fallaron las dos corridas. Se envía a mano.
- Apagar la felicitación diaria, o cambiar sus horas, desde Ajustes.
- Un botón para ejecutarla desde la aplicación.
- Un correo por cliente, otros destinatarios o el envío al cliente.
- Una alerta cuando falla una corrida.
- Editar el asunto o el texto del correo.

## Modelo de datos

### Migración `supabase/migrations/<timestamp>_daily_greeting.sql`

El timestamp debe ser posterior al de la migración `_holidays`.

```sql
create unique index email_log_daily_uniq
  on email_log (client_id, target_date)
  where type = 'daily' and status = 'sent';

-- The scheduled task has no user session, so it reads with the service role.
grant select on public.holidays to service_role;
```

No cambian tablas ni columnas, y no hay variables de entorno nuevas. `service_role` descarga los fondos de Storage sin necesitar políticas nuevas.

### Horario

En `vercel.json`, el horario `daily` cambia de `0 11 * * *` a `0 11,15 * * *`. Lo demás no cambia.

### Funciones de dominio

Puras, en `src/lib/domain/daily-greeting.ts`, con pruebas:

```ts
type PendingBirthday<T> = { client: T; targetDate: string };

// The birthdays of the covered dates without a successful send, by date.
// Clients keep the order they came in.
pendingBirthdays<T extends { id: string; birth_date: string }>(input: {
  clients: T[]; covered: string[]; sends: GreetingSend[];
}): PendingBirthday<T>[]

// Splits into groups whose encoded size is within the limit.
splitBySize<T>(items: T[], sizeOf: (item: T) => number, limit: number): T[][]
encodedSize(bytes: number): number        // 4 * ceil(bytes / 3)
```

- Cuenta un envío exitoso `manual` o `daily`; uno fallido no (BR-07).
- La fecha objetivo es la fecha cubierta, en su propio año (BR-04). Un cumpleaños del 29 de febrero sigue BR-05.
- Un elemento más pesado que el límite va solo en su grupo.

### Correo

`src/lib/email/daily-email.ts`, puro, con pruebas:

```ts
type DailyClient = GreetingEmailData;                 // as in the manual greeting
type DailyFailure = DailyClient & { reason: string }; // Spanish
buildDailyEmail(input: {
  today: string; greetings: DailyClient[]; failures: DailyFailure[];
  part: number; parts: number;
}): { subject: string; html: string; text: string }
```

Las líneas de detalle de un cliente las construye la misma función que en `greeting-email.ts`, que se exporta para esto.

Versión de texto:

```
Asunto: Felicitaciones de cumpleaños · Jueves 31 de diciembre de 2026

Felicitaciones de cumpleaños listas para reenviar. Las imágenes van adjuntas.

Cliente: María López
Cumpleaños: Viernes 1 de enero de 2027
Empresa interna: Empresa interna 01
Empresa cliente: Empresa cliente 03
Correo: maria@example.com
Teléfono: 33 1234 5678
Ver en InnovaBirthday: <link>

No se pudieron generar:

Cliente: Juan Pérez
Cumpleaños: Sábado 2 de enero de 2027
Empresa interna: Empresa interna 02
Motivo: No hay una plantilla activa para este cliente en su empresa interna.
Ver en InnovaBirthday: <link>
```

- Sin imágenes, el asunto es "Felicitaciones con errores · <fecha>", la línea inicial es "No se pudo generar ninguna felicitación." y no se agrega encabezado de lista.
- Con varias partes, el asunto termina en "(1 de 2)". Las fallas van solo en la primera.
- Todo valor se escapa en el HTML, y una línea sin valor se omite.
- Los adjuntos se nombran con `greetingFileName`. Un nombre repetido recibe `-2`, `-3`.

### Tarea programada

`src/lib/daily-greeting.ts`, solo servidor:

```ts
type DailyOutcome = "sent" | "nothing-pending" | "not-business-day"
  | "no-recipient" | "not-configured" | "failed" | "not-logged";
type DailyResult = { date: string; outcome: DailyOutcome; greetings: number; failures: number };
sendDailyGreeting(today: string): Promise<DailyResult>
```

En este orden:

1. Cargar los feriados desde `today` hasta 60 días después y tomar `getCoveredDates`. Si está vacío, terminar con `not-business-day`.
2. Cargar los clientes activos de esos meses y los envíos de las fechas cubiertas, y tomar `pendingBirthdays`. Si está vacío, terminar con `nothing-pending`.
3. Sin destinatario, terminar con `no-recipient`. Sin clave de API, terminar con `not-configured`.
4. Generar cada imagen con `generateGreeting`, una tras otra, con el año de la fecha objetivo. Un `GreetingError`, o un error lanzado para un cliente, es falla solo de ese cliente.
5. Dividir las imágenes con `splitBySize`, a 30 MB de tamaño codificado.
6. Por cada parte: construir el correo, enviarlo y escribir sus filas antes de la siguiente.

| Cliente | Fila en `email_log` |
|---|---|
| Imagen enviada | `sent`, con `provider_id` |
| Imagen en un correo que Resend rechazó | `failed`, con el `name: message` de Resend |
| Imagen no generada | `failed`, con `error = greeting_error: <código>` (`unexpected` para un error lanzado) |

- Las filas de los clientes sin imagen se escriben cuando la primera parte llega a Resend, sea cual sea su resultado.
- Las filas se escriben una por una. Una violación de unicidad (`23505`) significa que otra entrega ya la escribió, y se ignora. Cualquier otra falla al escribir tras un envío exitoso da `not-logged`.
- Una parte rechazada da `failed`, y las demás partes se envían igual.
- `greetings` es el número de imágenes enviadas y `failures` el de clientes no enviados.

**Segunda corrida.** Es la misma función. Envía lo que siga pendiente: los envíos fallidos, las felicitaciones corregidas o los clientes agregados después de las 11:00, y otra vez la lista de los que siguen fallando.

**Llave de idempotencia.** Con adjuntos, `daily/<today>/<hash>`, donde `hash` es `hashMessage(message)`. Sin adjuntos, `daily/<today>/<hora>/<hash>`, con la hora de México, para que la lista de las 15:00 no se tome como repetición de la de las 11:00.

**Las funciones existentes** reciben un cliente de Supabase opcional, y sin él siguen usando la sesión: `listHolidays`, `listActiveTemplates`, `backgroundExists`, `downloadBackground` y, por lo tanto, `prepareGreeting` y `generateGreeting`.

### Ruta

`GET /api/cron/daily` ejecuta primero los resúmenes que tocan y después la felicitación diaria. Un error en uno no detiene al otro.

- La respuesta cambia de un arreglo a `{ summaries: SummaryResult[]; daily: DailyResult }`.
- Es 200 cuando todos los resultados de resumen están bien y el diario es `sent`, `nothing-pending` o `not-business-day`. Si no, es 500.
- La ruta exporta `maxDuration = 300`.
- El JSON y el registro del servidor llevan fechas, resultados y conteos, nunca nombres ni correos.
- Los resúmenes también corren a las 15:00, así que uno fallido se reintenta el mismo día. El índice único evita un segundo envío.

### Historial

- `parseHistoryType` y el filtro de tipo aceptan `daily`, mostrado como "Felicitación diaria".
- `sendErrorMessage` convierte `greeting_error: <código>` en `greetingErrorMessage(código)`. Para `unexpected` dice "No se pudo generar la imagen."

### Estructura resultante

```
vercel.json                                 11:00 and 15:00
supabase/migrations/<timestamp>_daily_greeting.sql
src/
  app/
    api/cron/daily/route.ts, route.test.ts  + daily greeting
    (app)/history/_components/history-filters.tsx   + option
  lib/
    daily-greeting.ts, daily-greeting.test.ts
    greetings.ts                            optional client parameter
    list-params.ts                          + daily, with its test
    domain/
      daily-greeting.ts, daily-greeting.test.ts
      send-error.ts                         + greeting errors, with its test
    email/
      daily-email.ts, daily-email.test.ts
      greeting-email.ts                     exports the detail lines
    db/
      holidays.ts, templates.ts, template-backgrounds.ts   optional client parameter
      email-log.ts                          history type accepts daily
```

## Plan de implementación

1. **Migración.** Crearla. Comprobar: `npm run db:reset` la aplica, se rechaza una segunda fila `daily` `sent` del mismo cliente y fecha, y se acepta una segunda `failed`.
2. **Dominio.** Crear `domain/daily-greeting.ts` con pruebas: éxito por envío manual, solo fallos, cobertura entre dos años, 29 de febrero, nacimiento posterior a la fecha cubierta y la división en el límite. Comprobar: `npm test` pasa.
3. **Correo.** Crear `daily-email.ts` con pruebas: ambos asuntos, partes, fallas, campos vacíos y un nombre con `<` y `&`. Comprobar: `npm test` pasa, con las pruebas de la felicitación manual sin cambios.
4. **Acceso con service role.** Agregar el cliente opcional a las funciones de arriba. Comprobar: `npm run typecheck` pasa, y Feriados, la página de felicitación y "Descargar" funcionan como antes.
5. **Felicitación diaria.** Crear `lib/daily-greeting.ts` con pruebas que usan dobles para los datos, las imágenes y Resend. Cubrir cada resultado, cada fila de la tabla, las dos llaves y una violación de unicidad. Comprobar: `npm test` pasa.
6. **Ruta.** Llamarla desde la ruta y cambiar la respuesta, con sus pruebas. Comprobar, con `npm run dev`, `curl` y `?date=`: un día hábil envía lo pendiente, una segunda llamada responde `nothing-pending` y un sábado `not-business-day`.
7. **Historial.** Agregar la opción del filtro y las causas. Comprobar: las filas del paso 6 se listan y filtran, con su causa.
8. **Horario.** Cambiar `vercel.json`. Comprobar: `npm run build` pasa y, tras el despliegue, Vercel muestra `daily` con las dos horas.
9. **Documentación.** Actualizar cada documento y su copia en `docs/es/`, subiendo la versión y agregando una línea de "Cambios":
    - `docs/product-spec.md`: la Etapa 6 queda Definida; la segunda corrida y su recuperación; la pregunta sale de §7.
    - `docs/business-rules.md`: BR-07, BR-08 (correo sin imágenes, lista repetida), BR-09 y BR-10 (el intento de las 15:00) y BR-15 (el año de la fecha objetivo en la felicitación diaria).
    - `docs/emails.md`: E2 con su contenido, partes, registro y llaves; las dos horas.
    - `docs/database.md`: el índice como quedó y el nuevo privilegio.
    - `docs/architecture.md`: §3 archivos, §5 flujo y horas, §7 y §8.
    - `docs/ui-ux.md`: el filtro de Historial.
    - `docs/roadmap.md`: el estado de este spec y de la Etapa 6.
    - `docs/glossary.md`: la felicitación diaria. Este archivo no tiene copia.

    Comprobar: las copias en español coinciden con las inglesas.

## Criterios de aceptación

- [ ] `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` pasan en local, y el CI pasa en el pull request.
- [ ] `npm run db:reset` aplica la migración sin errores.
- [ ] La base de datos rechaza una segunda fila `daily` `sent` del mismo cliente y fecha objetivo.
- [ ] En sábado, domingo o feriado no se envía nada, no se escribe ninguna fila y el resultado es `not-business-day`.
- [ ] Una corrida el día hábil previo a un fin de semana o feriado incluye los cumpleaños de todas las fechas cubiertas.
- [ ] Con `?date=2026-12-31`, un cliente nacido el 2 de enero se felicita con fecha objetivo 2027-01-02 y 2027 en la imagen.
- [ ] Un cumpleaños ya enviado, a mano o por la tarea, no se incluye. Uno con solo intentos fallidos sí.
- [ ] **(Resend)** Llega un correo con las imágenes adjuntas, las mismas que guarda "Descargar", y los datos y enlace de cada cliente.
- [ ] **(Resend)** Un cliente sin plantilla aparece en la lista de fallas con el motivo, y las demás imágenes van adjuntas.
- [ ] **(Resend)** Cuando no se puede generar ninguna imagen, llega un correo sin adjuntos con la lista.
- [ ] **(Resend)** Una segunda corrida justo después de una exitosa no envía imágenes. Si queda alguna falla, envía la lista otra vez.
- [ ] **(Resend)** Tras un envío rechazado por Resend, la siguiente corrida con la causa corregida entrega el correo.
- [ ] Un cliente agregado o corregido entre las dos corridas se envía en la segunda.
- [ ] Las imágenes de más de 30 MB codificados se dividen en correos numerados, con las fallas en el primero (prueba unitaria).
- [ ] Cada cliente de un intento que llega a Resend tiene una fila `daily`, según la tabla.
- [ ] Sin destinatario o sin clave de API, la ruta responde 500 y no escribe filas.
- [ ] Un error en los resúmenes no detiene la felicitación diaria, y viceversa (prueba unitaria).
- [ ] La respuesta JSON y el registro del servidor no contienen nombres ni correos.
- [ ] Historial muestra y filtra "Felicitación diaria", con la causa de cada falla en español.
- [ ] Cumpleaños muestra "Enviada" tras un envío diario.
- [ ] El envío manual y los resúmenes funcionan como antes.
- [ ] **(Producción)** Vercel muestra el horario a las 11:00 y 15:00 America/Mexico_City.
- [ ] **(Producción)** Una felicitación llega sola un día hábil con cumpleaños.
- [ ] Todo módulo y símbolo exportado, creado o cambiado, tiene su comentario TSDoc.
- [ ] Los documentos del paso 9 y sus copias en `docs/es/` están actualizados.

## Decisiones

Las marcadas *(decisión mía)* no se preguntaron durante la definición y conviene revisarlas.

- **Sí:** una segunda corrida el mismo día, a las 15:00. **No:** enviar lo perdido el siguiente día hábil, que llega después del cumpleaños. **No:** solo el envío manual, que depende de que alguien lo note.
- **Sí:** los mismos datos por cliente que la felicitación manual, para reenviar sin abrir el sistema.
- **Sí:** correo aunque no se pueda generar ninguna imagen. **No:** solo una fila en Historial.
- **Sí:** la segunda corrida repite la lista de fallas, como recordatorio. **No:** enviarla una sola vez.
- **Sí:** varios correos cuando las imágenes pesan demasiado. **No:** ignorar el límite.
- **Sí:** siempre activa. **No:** un interruptor en Ajustes.
- **Sí:** un horario con dos horas, así los resúmenes también tienen un intento el mismo día. **No:** un segundo horario con su propia ruta, solo para dejar los resúmenes a las 11:00. *(decisión mía)*
- **Sí:** dividir a los 30 MB, que deja margen para el texto del correo. *(decisión mía)*
- **Sí:** el año de la fecha objetivo en la imagen, como desde Cumpleaños. El año actual estaría mal para un cumpleaños de enero felicitado el 31 de diciembre. *(decisión mía)*
- **Sí:** una felicitación que no se pudo generar no marca la corrida como error, porque el correo ya lo dice. *(decisión mía)*
- **Sí:** las fallas se guardan como `greeting_error: <código>`, para que Historial las explique sin una columna nueva. *(decisión mía)*
- **Sí:** los asuntos y textos del correo, y la numeración "(1 de 2)". *(decisión mía)*

## Riesgos

| Riesgo | Mitigación |
|---|---|
| Fallan las dos corridas | Aceptado: las filas fallidas están en Historial, Vercel marca las corridas como error y la felicitación se envía a mano |
| Resend repite una respuesta fallida para la misma llave, así que la segunda corrida no puede enviar | Un criterio de aceptación lo comprueba; si ocurre, se agrega la hora a todas las llaves |
| El correo se envía pero no se escribe una fila | Las imágenes sin cambios conservan la llave, así que Resend no las reenvía durante 24 horas |
| Los pendientes cambian entre corridas tras una fila faltante y una imagen se envía dos veces | Aceptado: requiere dos fallas, y una felicitación repetida solo la reenvía una persona |
| Tantas imágenes que la función pasa de 300 segundos | Las partes enviadas quedan registradas y la segunda corrida envía el resto. Muy por encima del uso esperado |
| En Hobby, cada corrida empieza dentro de los 15 minutos de su hora | Aceptable |
| El primer despliegue felicita a los clientes ya cargados | Es el propósito del spec; revisar el destinatario en Ajustes antes de desplegar |

## Qué **no** está en este spec

- Recuperación de días pasados.
- Un interruptor, otras horas o un botón para ejecutarla.
- Un correo por cliente, o el envío al cliente.
- Alertas cuando falla una corrida.

Cada una, si llega, va en su propio spec.
