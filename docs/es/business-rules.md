[English](../business-rules.md) · **Español**

# InnovaBirthday: Reglas de negocio (v0.8)

> Traducción de `business-rules.md` v0.8. Si difieren, manda la versión en inglés.

Deriva de [product-spec.md](product-spec.md) v0.13. Es la fuente única de las reglas del dominio: las specs y el código las citan por su ID (`BR-xx`). Cada tabla de ejemplos está pensada para convertirse en una prueba unitaria (Vitest).

**Cambios v0.8:** la [spec 12](../../specs/es/12-holidays.md) da a BR-02 su contenido: los días oficiales de la ley, la carga única de cada año y su botón, el aviso y la regla para los rangos de fechas.

**Cambios v0.7:** la [spec 10](../../specs/es/10-summaries.md) da a BR-09 y BR-10 su contenido, las semanas recortadas al mes, los dos intentos adicionales y la tabla de los días en que toca cada resumen.

**Cambios v0.6:** la [spec 09](../../specs/es/09-manual-send.md) convierte el reenvío manual de BR-07 en una regla con confirmación, y BR-13 indica que al eliminar un cliente se elimina también su historial de envíos.

**Cambios v0.5:** la [spec 08](../../specs/es/08-birthdays-screen.md) agrega BR-16 (los periodos de la pantalla Cumpleaños). BR-15 da el año del cumpleaños cuando la felicitación se abre desde esa pantalla.

**Cambios v0.4:** la [spec 07](../../specs/es/07-greeting-images.md) agrega BR-15 (los textos de la felicitación y la regla de ajuste), BR-06 da el resultado "sin textos", y BR-05 conserva el 29 de febrero en el texto de cumpleaños de la felicitación.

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
- Dos tipos: `official` (feriados oficiales de México, cargados cada año, ver abajo) y `company` (los agrega el administrador).
- Ambos tipos cuentan igual para BR-01.
- Como máximo un feriado por fecha.
- Los feriados oficiales son los días de descanso obligatorio del artículo 74 de la Ley Federal del Trabajo: 1 de enero; el primer lunes de febrero; el tercer lunes de marzo; 1 de mayo; 16 de septiembre; el tercer lunes de noviembre; 25 de diciembre; y el 1 de octubre, cada seis años desde 2024 (el siguiente es en 2030). Los días de elección no se incluyen: la de 2027 cae en domingo.
- Los feriados oficiales de un año se cargan una sola vez, con el botón "Cargar feriados oficiales". El botón aparece mientras el año no tiene ninguno y es el año actual o uno posterior, y los agrega sin diálogo. Un día eliminado después no se restaura. Un feriado de la empresa que ya está en una fecha oficial conserva su propia fila.
- Un feriado oficial solo se puede guardar en un año que ya tiene feriados oficiales.
- El aviso "Faltan los feriados oficiales de <año>" aparece en Cumpleaños y en Feriados cuando el año actual no tiene ninguno. Desde el 1 de diciembre revisa también el año siguiente.
- Un rango de fechas agrega un feriado por día, hasta 31 días. Omite fines de semana y fechas que ya son feriado, y dice cuántos días omitió.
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

El texto de cumpleaños de una felicitación conserva el día: un cliente nacido el 29 de febrero muestra "29 de febrero de 2027" en 2027, seguido del año de la felicitación, nunca el año de nacimiento (ver [BR-15](#br-15-textos-de-la-felicitación)).

## BR-06: Selección de plantilla
Para un cliente, se usa la plantilla activa de su empresa interna cuya audiencia coincide con su género. Si no existe, la plantilla Universal activa de esa empresa. Si no hay ninguna, el resultado es el error controlado "sin plantilla".

| Género del cliente | Plantillas activas de la empresa | Resultado |
|---|---|---|
| female | female, male | female |
| male | universal | universal |
| unspecified | female, male, universal | universal |
| unspecified | female, male | sin plantilla |
| female | (ninguna) | sin plantilla |
| female | female, sin textos | sin textos |

Si la plantilla elegida no tiene textos guardados, el resultado es "sin textos"; no se usa la plantilla Universal en su lugar ([BR-15](#br-15-textos-de-la-felicitación)).

## BR-07: Sin envíos dobles
El cumpleaños de un cliente (cliente, fecha objetivo) se felicita como máximo una vez con un envío exitoso. La ejecución diaria omite los cumpleaños que ya tienen un envío exitoso, manual o diario. Un envío fallido no cuenta. Después de un envío exitoso, la ejecución diaria nunca vuelve a enviar, y un reenvío manual solo se permite si el usuario lo confirma en un diálogo ([spec 09](../../specs/es/09-manual-send.md)). Un reenvío crea otra fila en el historial de envíos, y la lista de Cumpleaños sigue mostrando "Enviada".

## BR-08: Fallos parciales en el correo diario
Si una imagen no se puede generar (por ejemplo, "sin plantilla"), el correo se envía igual con las demás imágenes y lista los fallos. Cada fallo queda registrado.

## BR-09: Resumen mensual
Se envía el día 1 de cada mes, sin importar el día de la semana (hábil o no). Cuenta los cumpleaños del mes desglosados por semana, y cada semana por empresa interna, con el nombre y el cumpleaños de cada cliente. Las semanas van de lunes a domingo y se recortan al mes, así que suman su total: enero de 2027 tiene las semanas 1–3, 4–10, 11–17, 18–24 y 25–31. Las semanas sin cumpleaños aparecen con 0. No se envía si no hay cumpleaños. Como máximo un resumen mensual exitoso por mes. Sin un envío exitoso, se intenta otra vez los días 2 y 3 (tabla en [BR-10](#br-10-resumen-semanal)).

## BR-10: Resumen semanal
Se envía cada lunes, sea hábil o no. Lista los cumpleaños de lunes a domingo de esa semana, con la empresa interna, la empresa cliente y los mismos avisos que la pantalla Cumpleaños: "Enviada", "Envío fallido", "Sin plantilla" y "Sin textos". No se envía si no hay cumpleaños. Como máximo un resumen semanal exitoso por semana. Sin un envío exitoso, se intenta otra vez el martes y el miércoles, siempre con la semana completa. Si el lunes es día 1, se envían ambos resúmenes.

Días en que toca cada resumen, si todavía no se envió:

| Hoy | Día | Toca |
|---|---|---|
| 2026-12-28 | lunes | Semanal 2026-12-28 |
| 2026-12-30 | miércoles | Semanal 2026-12-28 |
| 2026-12-31 | jueves | Nada |
| 2027-01-01 | viernes | Mensual 2027-01-01 |
| 2027-01-03 | domingo | Mensual 2027-01-01 |
| 2027-02-01 | lunes | Mensual 2027-02-01 y semanal 2027-02-01 |
| 2027-02-04 | jueves | Nada |

## BR-11: Solo clientes activos
Solo los clientes activos (no eliminados) entran en los resúmenes y las felicitaciones.

## BR-12: Desactivación de empresas
Una empresa interna o cliente con clientes activos no se puede desactivar hasta reasignar esos clientes. Eliminar esa empresa no se bloquea por esta regla: también elimina sus clientes, tras una confirmación (ver BR-13).

## BR-13: Borrado lógico
Desactivar (`active = false`) es la acción por defecto y conserva el historial y sus referencias. El borrado físico es la excepción, para registros que no deberían existir (datos de prueba, errores, empresas que ya no existen): elimina la fila de forma permanente, sin posibilidad de deshacer. Eliminar una empresa elimina también todos sus clientes y todas sus plantillas (activas e inactivas) en la misma transacción, y después sus archivos de fondo. La confirmación muestra cuántos de cada uno se eliminarán, y una empresa con clientes o plantillas exige escribir su nombre exacto. Eliminar un cliente pide una confirmación sencilla. Eliminar un cliente pide una confirmación sencilla, y también elimina su historial de envíos: sus filas en el historial se borran con él ([database.md](database.md#registro-de-envíos-y-ajustes-spec-09)). Lo mismo pasa con los clientes de una empresa eliminada. Los diálogos lo indican.

## BR-14: Una plantilla activa por empresa y audiencia
Una empresa tiene como máximo una plantilla activa por cada audiencia. Crear o reactivar una plantilla cuando ya hay otra activa de la misma empresa y audiencia pide una confirmación que nombra la plantilla activa. Al confirmar, esa plantilla se desactiva (conserva su fila y su archivo de fondo) y la nueva queda activa. Las plantillas inactivas no tienen límite. Una plantilla cuya empresa interna está inactiva no se puede reactivar. Desactivar una plantilla deja a su empresa y audiencia sin plantilla activa, así que [BR-06](#br-06-selección-de-plantilla) da «sin plantilla» para esos clientes.

| Situación | Resultado |
|---|---|
| Empresa A, Mujer: plantilla T1 activa; crear T2 (Mujer) | Confirmación que nombra a T1. Si se confirma, T1 queda inactiva y T2 activa |
| Empresa A, Mujer: T1 inactiva y sin otra activa; reactivar T1 | T1 queda activa, sin confirmación |
| Empresa A, Mujer: T1 activa; reactivar T2 (inactiva) | Confirmación que nombra a T1. Cancelar deja T1 activa y T2 inactiva |
| Empresa A, Hombre: T1 activa; crear T2 (Mujer) | T2 queda activa; no hay conflicto, porque la audiencia es distinta |
| Empresa B inactiva; reactivar su plantilla inactiva | Rechazado: primero hay que reactivar la empresa |

## BR-15: Textos de la felicitación
Una plantilla genera felicitaciones solo cuando sus textos están guardados: para el nombre del cliente y para el texto de cumpleaños, la fuente, tamaño, color, mayúsculas, centro y ancho máximo ([spec 07](../../specs/es/07-greeting-images.md)). El texto de cumpleaños es el día y mes de la fecha de nacimiento, seguidos del año de la felicitación, en español: "9 de diciembre de 2026". El año es el actual en America/Mexico_City, nunca el año de nacimiento. Si la felicitación se abre desde la pantalla Cumpleaños, el año es el del cumpleaños ([BR-16](#br-16-periodos-de-cumpleaños)).

El texto nunca se corta. El ancho utilizable es el ancho máximo por 0.97.

1. Usar el tamaño entero más grande, desde el tamaño configurado hasta el 60% de él (redondeado hacia arriba), con el que el texto cabe en una línea.
2. Si ninguno cabe, usar el tamaño del 60% en dos líneas, partiendo en el espacio que deje la línea más ancha lo más angosta posible.
3. Si ni en dos líneas cabe, no se genera la felicitación: `name-too-long` para el nombre, `birthday-too-long` para el texto de cumpleaños.

| Texto | Resultado |
|---|---|
| "María López", cabe con el tamaño configurado | Una línea con el tamaño configurado |
| Nombre largo que solo cabe con un tamaño menor | Una línea con el tamaño menor |
| Nombre que cabe en dos líneas al 60% | Dos líneas al 60% |
| Nombre que ni en dos líneas cabe | `name-too-long`, sin imagen |
| Texto de cumpleaños en una caja demasiado angosta para dos líneas | `birthday-too-long`, sin imagen |

## BR-16: Periodos de Cumpleaños
La pantalla "Cumpleaños" muestra los cumpleaños de un periodo: un día, una semana calendario o un mes calendario ([spec 08](../../specs/es/08-birthdays-screen.md)).

| Elemento | Regla |
|---|---|
| Día | La fecha misma |
| Semana | De lunes a domingo, incluidos los días que ya pasaron |
| Mes | Del día 1 al último día, incluidos los días que ya pasaron |
| Por defecto | La semana de hoy en México |
| Anterior / Siguiente | Un día, siete días o un mes (al día 1 del mes) |

Un cliente aparece en el día del periodo en que cae su cumpleaños ([BR-04](#br-04-fecha-objetivo-del-cumpleaños) y [BR-05](#br-05-29-de-febrero)). Solo aparecen los clientes activos ([BR-11](#br-11-solo-clientes-activos)). Un día sin cumpleaños no se muestra.

Un cliente cuya felicitación no se puede hacer muestra la insignia "Sin plantilla" cuando no aplica ninguna plantilla ([BR-06](#br-06-selección-de-plantilla)), o "Sin textos" cuando la plantilla no tiene textos ([BR-15](#br-15-textos-de-la-felicitación)). Los demás clientes no muestran insignia.

| Cliente | Periodo | Aparece el |
|---|---|---|
| Nacido 1990-01-02 | Semana 2026-12-28 a 2027-01-03 | 2027-01-02 |
| Nacido 1992-02-29 | Febrero de 2027 | 2027-02-28 |
| Nacido 1992-02-29 | Febrero de 2028 | 2028-02-29 |
| Nacido 2026-12-23 | Semana 2026-12-21 a 2026-12-27 | No aparece: una fecha en o antes de la fecha de nacimiento no es cumpleaños |
