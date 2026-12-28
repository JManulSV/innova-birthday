[English](../emails.md) · **Español**

# InnovaBirthday: Catálogo de correos (v0.2)

> Traducción de `emails.md` v0.2. Si difieren, manda la versión en inglés.

Deriva de [product-spec.md](product-spec.md) v0.12. Lugar único para todos los correos que envía el sistema. El asunto y el cuerpo de cada correo se cierran en la spec de su etapa; este documento se actualiza en el mismo cambio.

**Cambios v0.2:** la [spec 09](../../specs/es/09-manual-send.md) define E1: su asunto, cuerpo, adjunto, filas del registro, la regla de Resend y su clave de idempotencia.

## Común a todos los correos
| Elemento | Valor |
|---|---|
| Proveedor | Resend, plan gratuito ([architecture.md](architecture.md#6-restricción-conocida-resend-sin-dominio-propio)) |
| Remitente | `onboarding@resend.dev` hasta tener dominio propio |
| Destinatario | Un único destinatario interno, `settings.notify_email` |
| Idioma | Español |
| Formato | HTML sencillo con alternativa en texto plano y enlace al sistema |
| Registro | Cada intento se escribe en `email_log` como `sent` o `failed` |
| Hora programada | 8:00, hora de México (cron a las 14:00 UTC) |

## Resumen
| ID | Correo | Disparador | Etapa | Clave de idempotencia |
|---|---|---|---|---|
| E1 | Felicitación manual | Botón "Enviar" en la página de la felicitación | 3 | Clave de Resend `manual/<clientId>/<targetDate>/<sentCount>/<sha256>` |
| E2 | Felicitación diaria | Cron diario, solo días hábiles | 6 | `(client_id, target_date)` por cliente cubierto |
| E3 | Resumen semanal | Cron diario, lunes | 4 | `(type, period_start)` = lunes |
| E4 | Resumen mensual | Cron diario, día 1 | 4 | `(type, period_start)` = día 1 |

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
- **Cuándo:** cada día hábil a las 8:00; cubre las fechas de [BR-03](business-rules.md#br-03-cobertura-diaria).
- **No se envía:** en días no hábiles, o cuando no hay nada pendiente.
- **Contenido:** un correo con todas las imágenes pendientes adjuntas; por cada cliente, al menos nombre, empresa interna y fecha de cumpleaños. Si alguna imagen falló (por ejemplo, "sin plantilla"), una lista de fallos ([BR-08](business-rules.md#br-08-fallos-parciales-en-el-correo-diario)). Diseño exacto: se define en la Etapa 6.
- **Registro:** una fila por cliente cubierto, `type = 'daily'`.
- **Tamaño:** verificar el límite total de adjuntos de Resend; dividir en varios correos si se supera (Etapa 6).

## E3: Resumen semanal
- **Cuándo:** cada lunes a las 8:00, sea hábil o no ([BR-10](business-rules.md#br-10-resumen-semanal)).
- **No se envía:** cuando no hay cumpleaños de lunes a domingo.
- **Contenido:** tabla con los cumpleaños de la semana (fecha, nombre, empresa interna; empresa cliente si la hay). Formato exacto: se define en la Etapa 4.
- **Registro:** una fila, `type = 'weekly'`, `period_start` = ese lunes.

## E4: Resumen mensual
- **Cuándo:** el día 1 de cada mes a las 8:00 ([BR-09](business-rules.md#br-09-resumen-mensual)).
- **No se envía:** cuando no hay cumpleaños en el mes.
- **Contenido:** total de cumpleaños del mes y conteo por semana. Si el desglose incluye también empresa interna: se define en la Etapa 4.
- **Registro:** una fila, `type = 'monthly'`, `period_start` = día 1.
