[English](../emails.md) · **Español**

# InnovaBirthday: Catálogo de correos (v0.4)

> Traducción de `emails.md` v0.4. Si difieren, manda la versión en inglés.

Deriva de [product-spec.md](product-spec.md) v0.14. Lugar único para todos los correos que envía el sistema. El asunto y el cuerpo de cada correo se cierran en la spec de su etapa; este documento se actualiza en el mismo cambio.

**Cambios v0.4:** la fila del registro dice que Historial ([spec 11](../../specs/es/11-send-history.md)) muestra cada intento, con su resultado y la causa de un fallo en español. Ningún correo cambia.

**Cambios v0.3:** la [spec 10](../../specs/es/10-summaries.md) define E3 y E4: sus asuntos, cuerpos, filas del registro, intentos adicionales y clave de idempotencia. La hora programada cambia de las 8:00 a las 11:00, y Vercel Schedules reemplaza al cron.

**Cambios v0.2:** la [spec 09](../../specs/es/09-manual-send.md) define E1: su asunto, cuerpo, adjunto, filas del registro, la regla de Resend y su clave de idempotencia.

## Común a todos los correos
| Elemento | Valor |
|---|---|
| Proveedor | Resend, plan gratuito ([architecture.md](architecture.md#6-restricción-conocida-resend-sin-dominio-propio)) |
| Remitente | `onboarding@resend.dev` hasta tener dominio propio |
| Destinatario | Un único destinatario interno, `settings.notify_email` |
| Idioma | Español |
| Formato | HTML sencillo con alternativa en texto plano y enlace al sistema |
| Registro | Cada intento se escribe en `email_log` como `sent` o `failed`, y Historial los muestra ([spec 11](../../specs/es/11-send-history.md)) |
| Hora programada | 11:00, hora de México (Vercel Schedules). En el plan Hobby la ejecución empieza dentro de los 15 minutos siguientes; en Pro, dentro de 1 minuto |

## Resumen
| ID | Correo | Disparador | Etapa | Clave de idempotencia |
|---|---|---|---|---|
| E1 | Felicitación manual | Botón "Enviar" en la página de la felicitación | 3 | Clave de Resend `manual/<clientId>/<targetDate>/<sentCount>/<sha256>` |
| E2 | Felicitación diaria | Tarea diaria, solo días hábiles | 6 | `(client_id, target_date)` por cliente cubierto |
| E3 | Resumen semanal | Tarea diaria, lunes (otra vez martes y miércoles si no se envió) | 4 | Clave de Resend `weekly/<periodStart>/<sha256>`, y `(type, period_start)` = lunes |
| E4 | Resumen mensual | Tarea diaria, día 1 (otra vez los días 2 y 3 si no se envió) | 4 | Clave de Resend `monthly/<periodStart>/<sha256>`, y `(type, period_start)` = día 1 |

## E1: Felicitación manual
- **Cuándo:** el usuario presiona "Enviar" (o "Volver a enviar") en la página de la felicitación, abierta desde "Cumpleaños" o desde "Clientes" ([spec 09](../../specs/es/09-manual-send.md)).
- **Destinatario:** el correo guardado en Ajustes (`settings.notify_email`).
- **Asunto:** `Felicitación de <nombre completo> · <fecha del cumpleaños>`, por ejemplo `Felicitación de María López · Miércoles 9 de diciembre de 2026`.
- **Cuerpo (texto):**
```
Felicitación de cumpleaños lista para reenviar. La imagen va adjunta.

Cliente: María López
Cumpleaños: Miércoles 9 de diciembre de 2026
Empresa interna: Empresa interna 01
Empresa cliente: Empresa cliente 03
Correo: maria@example.com
Teléfono: 33 1234 5678

Ver en InnovaBirthday: <enlace>
```
- **Contenido:** la imagen de la felicitación adjunta en JPG (`felicitacion-<nombre>.jpg`). Las líneas de empresa cliente, correo y teléfono se omiten cuando el cliente no tiene ese dato. El enlace abre la felicitación de ese cliente para el mismo año, en la vista de día, y es `APP_URL` más la ruta. La versión HTML escapa cada valor.
- **Antes de enviar:** si ese cumpleaños ya tiene un envío exitoso, el usuario confirma el reenvío ([BR-07](business-rules.md#br-07-sin-envíos-dobles)).
- **Registro:** una fila por cada intento que llega a Resend, `type = 'manual'`, con `client_id`, `target_date`, `recipient` y `status` `sent` (con `provider_id`) o `failed` (con `error`, el `name: message` de Resend).
- **Regla de Resend:** el remitente `onboarding@resend.dev` solo entrega a la dirección de la cuenta de Resend. Cualquier otro destinatario devuelve un error de validación, que se registra como `failed` y se muestra como "No se pudo enviar la felicitación. Vuelve a intentarlo." ([architecture.md](architecture.md#6-restricción-conocida-resend-sin-dominio-propio)).
- **Clave de idempotencia:** `manual/<clientId>/<targetDate>/<sentCount>/<sha256>`. `sentCount` es el número de envíos exitosos de ese cumpleaños, y el hash cubre todo el mensaje, con el adjunto. Dos clics simultáneos envían un solo correo; un reenvío confirmado tiene un `sentCount` nuevo, así que se envía; un nombre corregido cambia el hash, así que también se envía.

## E2: Felicitación diaria
- **Cuándo:** cada día hábil a las 11:00; cubre las fechas de [BR-03](business-rules.md#br-03-cobertura-diaria).
- **No se envía:** en días no hábiles, o cuando no hay nada pendiente.
- **Contenido:** un correo con todas las imágenes pendientes adjuntas; por cada cliente, al menos nombre, empresa interna y fecha de cumpleaños. Si alguna imagen falló (por ejemplo, "sin plantilla"), una lista de fallos ([BR-08](business-rules.md#br-08-fallos-parciales-en-el-correo-diario)). Diseño exacto: se define en la Etapa 6.
- **Registro:** una fila por cliente cubierto, `type = 'daily'`.
- **Tamaño:** verificar el límite total de adjuntos de Resend; dividir en varios correos si se supera (Etapa 6).

## E3: Resumen semanal
- **Cuándo:** cada lunes a las 11:00, sea hábil o no ([BR-10](business-rules.md#br-10-resumen-semanal)). Sin un envío exitoso, otra vez el martes y el miércoles, con la misma semana.
- **No se envía:** cuando no hay cumpleaños de lunes a domingo.
- **Asunto:** `Resumen semanal de cumpleaños · <semana>`, por ejemplo `Resumen semanal de cumpleaños · Del 4 al 10 de enero de 2027`.
- **Cuerpo (texto):**
```
3 cumpleaños esta semana.

Martes 5 de enero
- María López · Empresa interna 01 · Empresa cliente 03 · Enviada
- Juan Pérez · Empresa interna 02 · Sin plantilla

Sábado 9 de enero
- Ana Ruiz · Empresa interna 01

Ver en InnovaBirthday: <enlace>
```
- **Contenido:** los días con cumpleaños, y por cada cliente la empresa interna, la empresa cliente si la hay, y los avisos de la lista de Cumpleaños ("Enviada", "Envío fallido", "Sin plantilla", "Sin textos"). La versión HTML es una tabla (Fecha, Cliente, Empresa interna, Empresa cliente, Avisos) y escapa cada valor. El enlace abre esa semana en Cumpleaños.
- **Nunca incluye:** el correo, el teléfono, la edad ni el año de nacimiento de un cliente. Sin adjuntos.
- **Registro:** una fila por intento que llega a Resend, `type = 'weekly'`, `period_start` = ese lunes, sin cliente.
- **Clave de idempotencia:** `weekly/<periodStart>/<sha256>`; el hash cubre todo el mensaje. El índice único de `email_log` rechaza una segunda fila exitosa ([database.md](database.md#idempotencia)).

## E4: Resumen mensual
- **Cuándo:** el día 1 de cada mes a las 11:00 ([BR-09](business-rules.md#br-09-resumen-mensual)). Sin un envío exitoso, otra vez los días 2 y 3, con el mismo mes.
- **No se envía:** cuando no hay cumpleaños en el mes.
- **Asunto:** `Resumen mensual de cumpleaños · <mes>`, por ejemplo `Resumen mensual de cumpleaños · Enero de 2027`.
- **Cuerpo (texto):**
```
12 cumpleaños este mes.

Del 1 al 3 de enero: 0

Del 4 al 10 de enero: 3
Empresa interna 01: 2
- María López · Martes 5 de enero
- Ana Ruiz · Sábado 9 de enero
Empresa interna 02: 1
- Juan Pérez · Martes 5 de enero
...

Ver en InnovaBirthday: <enlace>
```
- **Contenido:** el total del mes, y cada semana recortada al mes con su total, también las que tienen 0. Cada semana lista sus empresas internas con el nombre y el cumpleaños de cada cliente. Sin avisos ni empresa cliente. La versión HTML es una tabla (Empresa interna, Cliente, Fecha) y escapa cada valor. El enlace abre ese mes en Cumpleaños.
- **Nunca incluye:** el correo, el teléfono, la edad ni el año de nacimiento de un cliente. Sin adjuntos.
- **Registro:** una fila por intento que llega a Resend, `type = 'monthly'`, `period_start` = día 1, sin cliente.
- **Clave de idempotencia:** `monthly/<periodStart>/<sha256>`, como en E3.
