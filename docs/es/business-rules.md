[English](../business-rules.md) · **Español**

# InnovaBirthday: Reglas de negocio (v0.3)

> Traducción de `business-rules.md` v0.2. Si difieren, manda la versión en inglés.

Deriva de [product-spec.md](product-spec.md) v0.9. Es la fuente única de las reglas del dominio: las specs y el código las citan por su ID (`BR-xx`). Cada tabla de ejemplos está pensada para convertirse en una prueba unitaria (Vitest).

**Cambios v0.3:** la [spec 06](../../specs/es/06-templates.md) agrega BR-14 (una plantilla activa por empresa y audiencia; activar otra la reemplaza tras una confirmación) y amplía BR-13: eliminar una empresa elimina también sus plantillas, y su confirmación las cuenta.

**Cambios v0.2:** la [spec 05](../../specs/es/05-physical-deletion.md) cambia BR-12 (solo bloquea la desactivación) y BR-13 (desactivar es la acción por defecto; el borrado físico también está disponible).

Todas las fechas son cadenas `YYYY-MM-DD` en hora de México (America/Mexico_City). "Hoy" siempre significa hoy en México, nunca la fecha del servidor.

## BR-01: Día hábil
Un día hábil es un día de lunes a viernes cuya fecha no está en el calendario de feriados (de cualquier tipo).

| Fecha | Día | ¿Feriado? | Día hábil |
|---|---|---|---|
| 2026-12-07 | Lun | No | Sí |
| 2026-12-12 | Sáb | No | No |
| 2026-12-25 | Vie | Sí | No |

## BR-02: Feriados
- Dos tipos: `official` (feriados oficiales de México, precargados cada año) y `company` (los agrega el administrador).
- Ambos tipos cuentan igual para BR-01.
- Como máximo un feriado por fecha.
- La lista oficial se revisa cada año, incluidos casos especiales como el cambio de gobierno cada seis años (el próximo es el 1 de octubre de 2030).

## BR-03: Cobertura diaria
En un día hábil, la ejecución diaria cubre hoy más todos los días no hábiles consecutivos que le siguen, hasta el siguiente día hábil (sin incluirlo). En un día no hábil la ejecución diaria no envía nada.

| Fecha de ejecución | Situación | Fechas cubiertas |
|---|---|---|
| Lun 2026-12-07 | Día normal | 12-07 |
| Vie 2026-12-11 | Sigue fin de semana | 12-11, 12-12, 12-13 |
| Sáb 2026-12-12 | No es día hábil | (nada) |
| Mar (feriado el miércoles) | Sigue un feriado | Mar, Mié |
| Jue (viernes feriado) | Feriado + fin de semana | Jue, Vie, Sáb, Dom |
| Jue 2026-12-24 | Vie 12-25 feriado + fin de semana | 12-24, 12-25, 12-26, 12-27 |
| Jue 2026-12-31 | Vie 2027-01-01 feriado + fin de semana | 2026-12-31, 2027-01-01, 2027-01-02, 2027-01-03 |

## BR-04: Fecha objetivo del cumpleaños
La fecha objetivo de un cumpleaños es la fecha cubierta en la que cae, **con el año de esa fecha**. En el último ejemplo de BR-03, un cliente nacido el 1990-01-02 tiene fecha objetivo `2027-01-02`, no `2026-01-02`.

## BR-05: 29 de febrero
Los clientes nacidos el 29 de febrero cumplen años el 28 de febrero en los años no bisiestos.

| Año | Nacido el 02-29: cumpleaños |
|---|---|
| 2027 | 2027-02-28 |
| 2028 | 2028-02-29 |

## BR-06: Selección de plantilla
Para un cliente, se usa la plantilla activa de su empresa interna cuya audiencia coincide con su género. Si no existe, la plantilla Universal activa de esa empresa. Si no hay ninguna, el resultado es el error controlado "sin plantilla".

| Género del cliente | Plantillas activas de la empresa | Resultado |
|---|---|---|
| female | female, male | female |
| male | universal | universal |
| unspecified | female, male, universal | universal |
| unspecified | female, male | sin plantilla |
| female | (ninguna) | sin plantilla |

## BR-07: Sin envíos dobles
El cumpleaños de un cliente (cliente, fecha objetivo) se felicita como máximo una vez con un envío exitoso. La ejecución diaria omite los cumpleaños que ya tienen un envío exitoso, manual o diario. Un envío fallido no cuenta. Si se permite reenviar manualmente después de un envío exitoso es una pregunta abierta de la Etapa 3.

## BR-08: Fallos parciales en el correo diario
Si una imagen no se puede generar (por ejemplo, "sin plantilla"), el correo se envía igual con las demás imágenes y lista los fallos. Cada fallo queda registrado.

## BR-09: Resumen mensual
Se envía el día 1 de cada mes, sin importar el día de la semana (hábil o no). Cuenta los cumpleaños del mes desglosados por semana. No se envía si no hay cumpleaños. Como máximo un resumen mensual exitoso por mes.

## BR-10: Resumen semanal
Se envía cada lunes, sea hábil o no. Lista los cumpleaños de lunes a domingo de esa semana. No se envía si no hay cumpleaños. Como máximo un resumen semanal exitoso por semana. Si el lunes es día 1, se envían ambos resúmenes.

## BR-11: Solo clientes activos
Solo los clientes activos (no eliminados) entran en los resúmenes y las felicitaciones.

## BR-12: Desactivación de empresas
Una empresa interna o cliente con clientes activos no se puede desactivar hasta reasignar esos clientes. Eliminar esa empresa no se bloquea por esta regla: también elimina sus clientes, tras una confirmación (ver BR-13).

## BR-13: Borrado lógico
Desactivar (`active = false`) es la acción por defecto y conserva el historial y sus referencias. El borrado físico es la excepción, para registros que no deberían existir (datos de prueba, errores, empresas que ya no existen): elimina la fila de forma permanente, sin posibilidad de deshacer. Eliminar una empresa elimina también todos sus clientes y todas sus plantillas (activas e inactivas) en la misma transacción, y después sus archivos de fondo. La confirmación muestra cuántos de cada uno se eliminarán, y una empresa con clientes o plantillas exige escribir su nombre exacto. Eliminar un cliente pide una confirmación sencilla. Qué pasa con el historial de envíos de un cliente eliminado es una pregunta abierta para la Etapa 3 ([database.md](database.md#preguntas-abiertas)).

## BR-14: Una plantilla activa por empresa y audiencia
Una empresa tiene como máximo una plantilla activa por cada audiencia. Crear o reactivar una plantilla cuando ya hay otra activa de la misma empresa y audiencia pide una confirmación que nombra la plantilla activa. Al confirmar, esa plantilla se desactiva (conserva su fila y su archivo de fondo) y la nueva queda activa. Las plantillas inactivas no tienen límite. Una plantilla cuya empresa interna está inactiva no se puede reactivar. Desactivar una plantilla deja a su empresa y audiencia sin plantilla activa, así que [BR-06](#br-06-selección-de-plantilla) da «sin plantilla» para esos clientes.

| Situación | Resultado |
|---|---|
| Empresa A, Mujer: plantilla T1 activa; crear T2 (Mujer) | Confirmación que nombra a T1. Si se confirma, T1 queda inactiva y T2 activa |
| Empresa A, Mujer: T1 inactiva y sin otra activa; reactivar T1 | T1 queda activa, sin confirmación |
| Empresa A, Mujer: T1 activa; reactivar T2 (inactiva) | Confirmación que nombra a T1. Cancelar deja T1 activa y T2 inactiva |
| Empresa A, Hombre: T1 activa; crear T2 (Mujer) | T2 queda activa; no hay conflicto, porque la audiencia es distinta |
| Empresa B inactiva; reactivar su plantilla inactiva | Rechazado: primero hay que reactivar la empresa |
