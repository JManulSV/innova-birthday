[English](../emails.md) · **Español**

# InnovaBirthday: Catálogo de correos (v0.1)

> Traducción de `emails.md` v0.1. Si difieren, manda la versión en inglés.

Deriva de [product-spec.md](product-spec.md) v0.7. Lugar único para todos los correos que envía el sistema. El asunto y el cuerpo de cada correo se cierran en la spec de su etapa; este documento se actualiza en el mismo cambio.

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
| E1 | Felicitación manual | Botón en la pantalla "Cumpleaños" | 3 | `(client_id, target_date)`, ver pregunta abierta |
| E2 | Felicitación diaria | Cron diario, solo días hábiles | 6 | `(client_id, target_date)` por cliente cubierto |
| E3 | Resumen semanal | Cron diario, lunes | 4 | `(type, period_start)` = lunes |
| E4 | Resumen mensual | Cron diario, día 1 | 4 | `(type, period_start)` = día 1 |

## E1: Felicitación manual
- **Cuándo:** el usuario presiona enviar para un cliente en la pantalla "Cumpleaños".
- **Contenido:** la imagen de felicitación de un cliente, adjunta. Asunto y cuerpo: se definen en la Etapa 3.
- **Antes de enviar:** avisar si ese cumpleaños ya tiene un envío exitoso ([BR-07](business-rules.md#br-07-sin-envíos-dobles)).
- **Registro:** una fila, `type = 'manual'`, con `client_id` y `target_date`.
- **Abierta:** si se permite reenviar después de un envío exitoso.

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
