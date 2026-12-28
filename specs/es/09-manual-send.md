[English](../09-manual-send.md) · **Español**

# SPEC 09 — Envío manual

> Traducción de `specs/09-manual-send.md`. Si difieren, manda la versión en inglés.

> **Status:** Implementado
> **Depende de:** SPEC 04, SPEC 05, SPEC 07, SPEC 08
> **Fecha:** 2026-12-24
> **Objetivo:** Permitir a los usuarios con sesión enviar por correo la imagen de felicitación de un cliente al destinatario interno desde la página de felicitación, con cada intento registrado y un aviso antes de enviar otra vez el mismo cumpleaños.

## Por qué existe esta spec

Cierra la Etapa 3 ([roadmap](../../docs/es/roadmap.md)) y alcanza el hito M3: una felicitación se genera y se envía por correo desde el sistema. También crea la base que reutilizan las specs siguientes: el módulo de Resend, el registro de envíos y el ajuste del destinatario.

La pantalla Ajustes estaba planeada para la Etapa 4. Pasa a esta spec porque enviar necesita un destinatario, y cambiarlo no debería depender de un desarrollador.

**Límites de Resend**, revisados en su documentación el 2026-12-24:

- `onboarding@resend.dev` solo entrega al correo de la cuenta de Resend ([fuente](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain)).
- El plan gratis permite 100 correos al día y 3,000 al mes ([fuente](https://resend.com/docs/knowledge-base/account-quotas-and-limits)).
- Un correo puede pesar 40 MB con sus adjuntos ([fuente](https://resend.com/docs/api-reference/emails/send-email)). Una felicitación pesa unos 0.4 MB (spec 07).

## Requisitos previos

- **Cuenta de Resend.** Todavía no existe. Debe crearse con el correo del destinatario, y después hace falta una clave de API. Todos los pasos se pueden construir sin ella, pero los criterios de aceptación marcados con **(Resend)** no se pueden comprobar.
- **Variables de producción.** `SUPABASE_SERVICE_ROLE_KEY` y `APP_URL` deben estar en Vercel antes de desplegar esta spec. Sin ellas la app no arranca.

## Alcance

**Incluye:**

- Un botón **Enviar** en la página de felicitación, junto a "Descargar". Funciona cuando la página se abre desde Cumpleaños y desde Clientes.
- La fecha del cumpleaños que se enviará, el destinatario y el último envío, junto al botón.
- Reenviar después de un envío exitoso, con un diálogo de confirmación que dice cuándo se envió y a quién.
- Un correo por envío (E1): la imagen adjunta, los datos y el contacto del cliente, y un enlace al sistema.
- La tabla `email_log`, con una fila por intento, exitoso o fallido.
- La tabla `settings` y una pantalla **Ajustes** en `/settings`, con el correo del destinatario como único campo.
- Insignias "Enviada" y "Envío fallido" en la lista de Cumpleaños.
- Eliminar un cliente también elimina su historial de envíos. Los diálogos de eliminación lo dicen.
- Una dependencia: `resend`.
- Tres variables de entorno: `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY` y `APP_URL`.
- Actualización de los documentos globales que cambia esta spec, con sus copias en `docs/es/`.

**Fuera de alcance (para specs futuras):**

- Un botón de envío en la lista de Cumpleaños, o enviar varias felicitaciones a la vez.
- La pantalla Historial (`10-summaries-history`).
- El envío automático y los resúmenes (`10-summaries-history`, `12-daily-greeting`).
- Enviar directamente al cliente, a varios destinatarios, o elegir el destinatario en cada envío.
- Editar el asunto o el texto del correo.
- Registrar qué usuario presionó el botón.
- Reintentos automáticos, y saber si el correo se abrió o rebotó.
- Un dominio propio como remitente.

## Modelo de datos

### Migración `supabase/migrations/<timestamp>_email_log_settings.sql`

El timestamp debe ser posterior a `20261223120000_template_config.sql`.

```sql
create type email_type as enum ('manual','daily','weekly','monthly');
create type send_status as enum ('sent','failed');

create table email_log (
  id uuid primary key default gen_random_uuid(),
  type email_type not null,
  client_id uuid references clients(id) on delete cascade,
  target_date date,                         -- el cumpleaños, en su propio año (BR-04)
  recipient text not null,
  status send_status not null,
  provider_id text,                         -- id del mensaje en Resend
  error text,
  sent_at timestamptz not null default now(),
  check (type not in ('manual','daily') or (client_id is not null and target_date is not null))
);
create index email_log_target_idx on email_log (target_date, client_id);

create table settings (                     -- una sola fila; sin fila significa "aún no hay destinatario"
  id int primary key default 1 check (id = 1),
  notify_email text not null check (char_length(notify_email) between 3 and 254),
  updated_at timestamptz not null default now()
);
create trigger settings_set_updated_at before update on settings
  for each row execute function set_updated_at();
```

La misma migración activa RLS y define los privilegios:

| Tabla | `authenticated` | `service_role` | `anon` |
|---|---|---|---|
| `email_log` | `select` | `select`, `insert` | Nada |
| `settings` | `select`, `insert`, `update` | `select` | Nada |

- Cada operación de `authenticated` tiene su política. `service_role` se salta RLS, pero igual necesita los privilegios de tabla.
- `authenticated` no puede escribir el registro, así que nadie puede alterarlo desde el navegador.
- El borrado en cascada también cubre `delete_internal_company` y `delete_client_company`, porque ambas borran a los clientes. Esas funciones no cambian.
- `period_start` y los índices únicos de los resúmenes y de la felicitación diaria llegan con las specs que los usan.
- Ningún índice único cubre `manual`, porque se permite reenviar.

### Variables de entorno

| Variable | Obligatoria | Uso |
|---|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | Sí | Escribe `email_log`. En local la muestra `npx supabase status` |
| `APP_URL` | Sí | Base del enlace del correo. En local, `http://localhost:3000` |
| `RESEND_API_KEY` | No | Sin ella, o vacía, la app funciona y "Enviar" muestra su mensaje |

`src/lib/env.ts` las valida. Ninguna empieza con `NEXT_PUBLIC_`. `.env.example`, los dos README y `ci.yml` (con valores de relleno) las incluyen.

### Funciones de dominio

Puras, en `src/lib/domain/`, con pruebas:

```ts
// greeting-sends.ts
type GreetingSend = { clientId: string; targetDate: string; status: "sent" | "failed"; recipient: string; sentAt: string };
type SendSummary = { status: "sent" | "failed"; recipient: string; sentAt: string; sentCount: number };
summarizeSends(sends: GreetingSend[]): SendSummary | null
summarizeByBirthday(sends: GreetingSend[]): Map<string, SendSummary>   // clave: `${clientId}|${targetDate}`

// birthdays.ts (se agrega)
birthdayToGreet(birthDate: string, year: number): string | null

// mexico-date.ts (se agrega)
formatMexicoDateTime(instant: string): string   // "24/12/2026 a las 09:15"
```

- `summarizeSends` recibe los envíos de un cumpleaños. Devuelve el último exitoso. Si ninguno fue exitoso, devuelve el último fallido. Sin envíos devuelve `null`.
- Un reenvío fallido después de un envío exitoso sigue contando como enviado ([BR-07](../../docs/es/business-rules.md)).
- `birthdayToGreet` usa `birthdayInYear` ([BR-05](../../docs/es/business-rules.md)). Devuelve `null` cuando la fecha es igual o anterior a la de nacimiento.

### Correo

`src/lib/email/`:

```ts
// greeting-email.ts: puro, con pruebas
type GreetingEmailData = {
  fullName: string; internalCompany: string; clientCompany: string | null;
  email: string | null; phone: string | null; targetDate: string; url: string;
};
buildGreetingEmail(data: GreetingEmailData): { subject: string; html: string; text: string }

// resend.ts: solo servidor
type EmailMessage = { to: string; subject: string; html: string; text: string;
  attachments: { filename: string; content: Buffer }[] };
isEmailConfigured(): boolean
sendEmail(message: EmailMessage, idempotencyKey: string): Promise<
  { ok: true; providerId: string } | { ok: false; error: string }>
```

- Remitente: `InnovaBirthday <onboarding@resend.dev>`, una constante en `resend.ts`.
- Cada valor se escapa antes de entrar al HTML. Las líneas sin valor se omiten.
- El adjunto es el JPG de `generateGreeting`, con el nombre de `greetingFileName`.
- El enlace es `APP_URL` más `buildGreetingHref(clientId, year, { view: "day", date: targetDate })`.
- `sendEmail` convierte en `{ ok: false }` tanto los errores que devuelve Resend como los errores de red que lanza.

Texto del correo:

```
Asunto: Felicitación de María López · Miércoles 9 de diciembre de 2026

Felicitación de cumpleaños lista para reenviar. La imagen va adjunta.

Cliente: María López
Cumpleaños: Miércoles 9 de diciembre de 2026
Empresa interna: Empresa interna 01
Empresa cliente: Empresa cliente 03
Correo: maria@example.com
Teléfono: 33 1234 5678

Ver en InnovaBirthday: <enlace>
```

La fecha es la fecha objetivo, escrita con `periodTitle("day", …)`. Para un cliente nacido el 29 de febrero dice 28 de febrero en años no bisiestos, mientras que la imagen dice "29 de febrero" (BR-05).

### Acceso a datos

```ts
// src/lib/db/supabase-admin.ts: cliente con service role, solo servidor, sin cookies
createSupabaseAdminClient(): SupabaseClient<Database>

// src/lib/db/email-log.ts
listGreetingSends({ from, to, clientId? }: { from: string; to: string; clientId?: string }): Promise<GreetingSend[]>
insertEmailLog(row): Promise<void>        // la única función que usa el service role

// src/lib/db/settings.ts
getNotifyEmail(): Promise<string | null>
saveNotifyEmail(email: string): Promise<void>
```

`listGreetingSends` lee las filas `manual` y `daily` cuyo `target_date` está entre `from` y `to`, ambos incluidos. Igual que `listBirthdayClients`, lanza un error si Supabase corta el resultado en 1000 filas.

### Server Actions

**`sendGreeting(clientId, year, confirmResend)`** en `clients/[id]/greeting/actions.ts`:

```ts
type SendGreetingResult =
  | { ok: true; recipient: string }
  | { ok: false; reason: "already-sent"; sentAt: string; recipient: string }
  | { ok: false; reason: "error"; message: string };
```

Trabaja en este orden:

1. Revisa la sesión y valida el id y el año (2000 a 2100).
2. Carga el cliente y calcula la fecha objetivo con `birthdayToGreet`.
3. Revisa el destinatario e `isEmailConfigured()`.
4. Lee los envíos anteriores. Si uno fue exitoso y `confirmResend` es falso, devuelve `already-sent`.
5. Genera la imagen. Un `GreetingError` devuelve su mensaje.
6. Envía el correo.
7. Escribe una fila en `email_log`, `sent` o `failed`, y revalida `/birthdays` y la página de felicitación.

- Los fallos de los pasos 1 a 5 no se registran, porque no se envió nada.
- `error` guarda el nombre y el mensaje que devolvió Resend. El usuario solo ve el mensaje en español. El log del servidor lleva el id del cliente, la fecha objetivo y el nombre del error.
- Si el correo se envió pero no se pudo escribir la fila, el usuario ve el mensaje de "sin registrar".

**Clave de idempotencia.** `manual/<clientId>/<targetDate>/<sentCount>/<hash>`. `sentCount` es el número de envíos exitosos hasta ese momento, y `hash` es el SHA-256 del mensaje completo. Dos clics simultáneos producen la misma clave, y Resend envía un solo correo dentro de 24 horas. Un reenvío confirmado tiene un `sentCount` nuevo, así que sí se envía. Un nombre o una plantilla corregidos cambian el hash, así que también se envía.

**`saveSettings(previous, formData)`** en `settings/actions.ts` revisa la sesión, valida el correo con Zod (sin espacios alrededor, 254 caracteres como máximo) y guarda la fila.

### Pantallas

**Página de felicitación.** Debajo de la imagen aparece una sección "Envío", solo cuando la felicitación se puede generar:

| Situación | Muestra |
|---|---|
| Nunca enviada | Cumpleaños, destinatario y "Enviar" |
| Enviada | Lo mismo, el último envío y "Volver a enviar", que abre el diálogo |
| Solo intentos fallidos | Lo mismo, el último intento fallido y "Enviar" |
| Sin destinatario | El mensaje e "Ir a Ajustes", sin botón de envío |
| La fecha no es un cumpleaños | El mensaje, sin botón de envío |

- El primer envío no pide confirmación: la imagen, la fecha y el destinatario están a la vista.
- Mientras se envía, el botón está deshabilitado y muestra un indicador de carga.
- Si otra persona la envió después de abrir la página, la acción devuelve `already-sent` y se abre el diálogo.
- Después de enviar aparece un aviso y la sección muestra el estado nuevo sin recargar.

**Lista de Cumpleaños.** Cada cliente muestra "Enviada" o "Envío fallido" para ese cumpleaños, antes de las insignias "Sin plantilla" y "Sin textos".

**Ajustes.** Un campo con el correo actual, y "Guardar". Es el último elemento del menú lateral.

### Texto de la interfaz (español)

| Dónde | Texto |
|---|---|
| Título de la sección | "Envío" |
| Datos | "Cumpleaños: Sábado 2 de enero de 2027" · "Destinatario: correo" |
| Último envío | "Enviada el 24/12/2026 a las 09:15 a correo." · "El último intento falló el 24/12/2026 a las 09:15." |
| Botones | "Enviar" · "Volver a enviar" · "Enviando…" |
| Diálogo | Título "¿Volver a enviar la felicitación?" · "Ya se envió el 24/12/2026 a las 09:15 a correo. Se enviará otro correo a correo." · "Cancelar", "Volver a enviar" |
| Éxito | "Felicitación enviada a correo." |
| Sin destinatario | "Falta el correo del destinatario." · "Ir a Ajustes" |
| No es un cumpleaños | "Esa fecha no es un cumpleaños de este cliente." |
| Sin configurar | "El envío de correos todavía no está configurado." |
| Envío fallido | "No se pudo enviar la felicitación. Vuelve a intentarlo." |
| Sin registrar | "La felicitación se envió, pero no se pudo guardar en el historial. No la envíes otra vez." |
| Insignias | "Enviada" · "Envío fallido" |
| Menú y título de la página | "Ajustes" |
| Campo | "Correo del destinatario" |
| Ayuda del campo | "Aquí llegan las felicitaciones para reenviarlas. Mientras no haya un dominio propio, debe ser el correo con el que se creó la cuenta de Resend." |
| Errores del campo | "Escribe un correo válido." · "El correo no puede pasar de 254 caracteres." |
| Aviso de ajustes | "Ajustes guardados." |
| Eliminar un cliente (se agrega) | "También se eliminará su historial de envíos." |
| Eliminar una empresa con clientes (se agrega) | "También se eliminará el historial de envíos de sus clientes." |

### Estructura resultante

```
package.json                                + resend
.env.example, README.md, README.es.md       + las tres variables
.github/workflows/ci.yml                    + valores de relleno
supabase/migrations/<timestamp>_email_log_settings.sql
supabase/seed.sql                           + fila de settings con destinatario@example.com
src/
  app/(app)/
    layout.tsx                              + "Ajustes", último del menú
    settings/
      page.tsx, actions.ts, schema.ts, schema.test.ts
      _components/settings-form.tsx
    birthdays/
      page.tsx                              + envíos del periodo
      _components/birthday-list.tsx         + insignias
    clients/
      _components/client-row-actions.tsx    + frase del historial en el diálogo de eliminar
      [id]/greeting/
        page.tsx                            + sección "Envío"
        actions.ts, actions.test.ts
        _components/send-greeting.tsx       botón, diálogo y avisos
  lib/
    env.ts                                  + tres variables
    domain/
      greeting-sends.ts, greeting-sends.test.ts
      birthdays.ts, mexico-date.ts, company-deletion.ts     cambian, con sus pruebas
    email/
      greeting-email.ts, greeting-email.test.ts, resend.ts
    db/
      supabase-admin.ts, email-log.ts, settings.ts
      database.types.ts                     regenerado
```

## Plan de implementación

1. **Migración y tipos.** Crear la migración, agregar la fila al seed y ejecutar `npm run db:types`. Comprobar: `npm run db:reset` la aplica. Como `authenticated`, insertar en `email_log` se rechaza. Eliminar un cliente con filas en el registro las elimina.
2. **Entorno.** Agregar las tres variables a `env.ts`, `.env.example`, los dos README y `ci.yml`. Comprobar: la app arranca sin `RESEND_API_KEY`, y sin `APP_URL` falla nombrando la variable.
3. **Ajustes.** Crear `db/settings.ts`, la página, el formulario, la acción y el enlace del menú. Comprobar: guardar un correo, recargar y verlo. Un correo inválido muestra su mensaje.
4. **Funciones de dominio.** Crear `greeting-sends.ts`, y agregar `birthdayToGreet` y `formatMexicoDateTime`, con pruebas. Las pruebas cubren: éxito y después fallo, solo fallos, sin envíos, dos años del mismo cliente, 29 de febrero, un año anterior al nacimiento, y un instante que en UTC es otro día. Comprobar: `npm test` pasa.
5. **Correo.** Instalar `resend`. Crear `greeting-email.ts` con pruebas, y `resend.ts`. Las pruebas cubren: campos opcionales vacíos, un nombre con `<` y `&`, y el asunto. Comprobar: `npm test` y `npm run build` pasan.
6. **Acción de envío.** Crear `supabase-admin.ts`, `email-log.ts` y `sendGreeting`, con pruebas que simulan la sesión, los datos y Resend. Las pruebas cubren cada resultado, que solo los pasos 6 y 7 escriben una fila, y la clave de idempotencia. Comprobar: `npm test` pasa.
7. **Página de felicitación.** Crear `send-greeting.tsx` y la sección "Envío". Comprobar: sin clave de API, "Enviar" muestra su mensaje y no registra nada. Con una clave inválida, el intento queda registrado como fallido. Con la clave real, el correo llega.
8. **Insignias en Cumpleaños.** Leer los envíos del periodo y mostrar las insignias. Comprobar: una felicitación enviada muestra "Enviada" en las tres vistas, y solo en el año que se envió.
9. **Diálogos de eliminación.** Agregar la frase del historial al diálogo del cliente y a `deletionWarning`, con sus pruebas. Comprobar: abrir los dos diálogos.
10. **Documentación.** Actualizar cada documento y su copia en `docs/es/`, subiendo la versión y agregando una línea de "Cambios":
    - `docs/product-spec.md`: la Etapa 3 pasa a Definida. La pantalla Ajustes pasa de la Etapa 4 a la Etapa 3. Las dos preguntas de la Etapa 3 salen de §7.
    - `docs/business-rules.md`: BR-07 (el envío diario nunca repite; un reenvío manual se permite con confirmación) y BR-13 (el historial de envíos se elimina con el cliente).
    - `docs/database.md`: las dos tablas como se crearon, Idempotencia, los privilegios, y las dos preguntas cerradas.
    - `docs/emails.md`: E1 con su contenido, su regla de reenvío y su clave de idempotencia.
    - `docs/architecture.md`: §3 carpetas, §6 verificada, y las tres variables.
    - `docs/ui-ux.md`: §2 (Ajustes en la Etapa 3) y §3 (repetir un envío pide confirmación; las insignias de envío).
    - `docs/roadmap.md`: el estado de esta spec, y `10-summaries-history-settings` pasa a `10-summaries-history`.
    - `docs/glossary.md`: "Envío manual" se hace desde la página de felicitación. Este archivo es bilingüe y no tiene copia.

    Comprobar: las copias en español coinciden con las versiones en inglés.

## Criterios de aceptación

- [ ] `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` pasan en local, y el flujo de CI pasa en el pull request.
- [x] `npm run db:reset` aplica la migración sin errores.
- [x] Un usuario con sesión puede leer `email_log`, pero no insertar, cambiar ni borrar sus filas por la API de Supabase. Un usuario anónimo no puede leer ninguna de las dos tablas.
- [x] La app arranca sin `RESEND_API_KEY`. En ese caso "Enviar" muestra "El envío de correos todavía no está configurado." y no escribe ninguna fila.
- [x] "Ajustes" es el último elemento del menú. Un correo válido se conserva después de recargar, y uno inválido muestra su mensaje y no guarda nada.
- [x] Sin destinatario, la página de felicitación muestra "Falta el correo del destinatario." con el enlace a Ajustes, y sin botón de envío.
- [x] **(Resend)** "Enviar" entrega un correo al destinatario, con la misma imagen que guarda "Descargar".
- [x] **(Resend)** El correo tiene el asunto y las líneas de la sección "Correo". Un cliente sin empresa cliente, correo o teléfono no deja líneas vacías.
- [x] **(Resend)** El enlace del correo abre la felicitación de ese cliente con el mismo año cuando hay sesión.
- [x] Cada intento que llega a Resend escribe una fila, `sent` con su `provider_id` o `failed` con su `error`.
- [x] Un envío fallido muestra "No se pudo enviar la felicitación. Vuelve a intentarlo.", sin detalle técnico.
- [x] Después de un envío exitoso, la página muestra la fecha, la hora de México y el destinatario sin recargar, y el botón dice "Volver a enviar".
- [x] "Volver a enviar" abre el diálogo. "Cancelar" no envía nada, y confirmar envía otro correo y escribe otra fila.
- [x] Si la felicitación se envió desde otra pestaña, "Enviar" abre el diálogo en lugar de enviar.
- [x] Dos envíos simultáneos de la misma felicitación usan la misma clave de idempotencia (prueba unitaria).
- [x] Una felicitación abierta desde Cumpleaños para enero de 2027 se registra con un `target_date` de 2027. Abierta desde Clientes usa el año actual, y la página muestra esa fecha antes de enviar.
- [x] Un cliente nacido el 29-02 se registra con `target_date` 2027-02-28 para 2027.
- [x] Un año en que el cliente no había nacido, o el mismo año de nacimiento, muestra "Esa fecha no es un cumpleaños de este cliente." y una petición falsificada no envía nada.
- [x] Cumpleaños muestra "Enviada" después de un éxito, aunque un reenvío posterior haya fallado, y "Envío fallido" cuando todos los intentos fallaron. El cumpleaños de otro año no muestra insignia.
- [x] Un cliente cuya felicitación no se puede generar muestra su mensaje, como antes, y no tiene sección "Envío".
- [x] Eliminar un cliente, o una empresa con clientes, elimina sus filas de `email_log`, y los dos diálogos lo dicen.
- [x] `sendGreeting` y `saveSettings` no hacen nada sin sesión.
- [x] La clave de service role no aparece en los archivos de `.next/static`.
- [x] En una pantalla de ancho de teléfono, la página de felicitación y Ajustes no tienen desplazamiento horizontal.
- [x] Cada módulo y símbolo exportado que se crea o cambia tiene su comentario TSDoc (sin contar `src/components/ui/` ni `database.types.ts`).
- [x] Los documentos del paso 10 y sus copias en `docs/es/` están actualizados.

## Decisiones

Los puntos marcados con *(decisión mía)* no se preguntaron durante la definición y conviene revisarlos al leer esta spec.

- **Sí:** un reenvío manual después de un envío exitoso, con confirmación. Cubre un correo borrado o un nombre corregido. **No:** bloquearlo, que obliga a enviar por fuera del sistema.
- **Sí:** la tabla `settings` y la pantalla Ajustes ahora. **No:** cargar el correo a mano en Supabase, ni una variable de entorno, porque ambas necesitan un desarrollador para cambiarlo.
- **Sí:** enviar solo desde la página de felicitación, para ver antes la imagen. **No:** un botón en la lista.
- **Sí:** enviar también desde Clientes. **No:** solo desde Cumpleaños. El año desde Clientes es el actual, así que la página muestra la fecha completa antes de enviar.
- **Sí:** eliminar un cliente elimina su historial de envíos. **No:** conservar las filas sin el cliente. **No:** impedir la eliminación, que cambiaría la spec 05.
- **Sí:** el correo y el teléfono del cliente en el mensaje, para que el destinatario lo reenvíe sin abrir el sistema. Esos datos pasan por Resend.
- **Sí:** dos insignias, "Enviada" y "Envío fallido", para que se noten los fallos. **No:** solo "Enviada".
- **Sí:** los diálogos de eliminación mencionan el historial. *(decisión mía)*
- **Sí:** sin confirmación en el primer envío. La página ya muestra lo que se enviará. *(decisión mía)*
- **Sí:** se puede enviar cualquier cumpleaños, pasado o futuro. Permite enviar uno que se olvidó o preparar enero en diciembre. Una felicitación enviada antes de tiempo cuenta como enviada para el envío diario (BR-07). *(decisión mía)*
- **Sí:** `RESEND_API_KEY` es opcional, para poder desplegar antes de que exista la cuenta. *(decisión mía)*
- **Sí:** el registro se escribe con el service role, como dice `database.md`. **No:** una política de inserción para los usuarios, que podrían escribir envíos falsos. *(decisión mía)*
- **Sí:** la clave de idempotencia de Resend contra los dobles clics. **No:** una fila "enviando" en la base de datos, que quedaría atorada si la función se detiene a la mitad. *(decisión mía)*
- **Sí:** `APP_URL` como variable. **No:** tomar la dirección de la petición, que el visitante puede alterar. *(decisión mía)*
- **Sí:** el correo se arma con texto simple. **No:** React Email, innecesario para un mensaje sencillo. *(decisión mía)*
- **No:** registrar quién presionó el botón. No se pidió, y se puede agregar una columna después. *(decisión mía)*

## Riesgos

| Riesgo | Mitigación |
|---|---|
| El destinatario no es el correo de la cuenta de Resend, y todos los envíos fallan | La ayuda del campo en Ajustes lo explica; el fallo se registra con el motivo de Resend |
| El despliegue falla porque falta una variable obligatoria en Vercel | Es un requisito previo, y el error de arranque nombra la variable |
| Alguien envía en diciembre una felicitación de enero desde Clientes, con el año que ya pasó | La fecha completa aparece junto al botón; Cumpleaños sigue siendo el camino recomendado |
| El correo se envió pero la fila no se escribió, y parece no enviada | El mensaje dice que no se envíe otra vez; la misma clave evita un duplicado durante 24 horas si nada cambió |
| Datos personales en el correo y en Resend | Un solo destinatario interno; el log del servidor nunca incluye nombres, correos ni teléfonos |
| El enlace del correo pide sesión y después abre Cumpleaños, no la felicitación | Aceptado: el inicio de sesión siempre lleva a la página de inicio (spec 01), y el correo ya trae la imagen |
| Se agotan los 100 correos diarios | Muy por encima del uso esperado; el intento se registra como fallido y se puede repetir al día siguiente |

## Qué **no** está en esta spec

- Enviar desde la lista, o varias felicitaciones a la vez.
- La pantalla Historial, los resúmenes o cualquier envío automático.
- Enviar al cliente, o a varios destinatarios.
- Editar el correo antes de enviarlo.
- Registrar quién lo envió, reintentos automáticos, o saber si se abrió o rebotó.
- Un dominio propio como remitente.

Cada una de esas cosas, si llega, va en su propia spec.
