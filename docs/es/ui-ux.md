[English](../ui-ux.md) · **Español**

# InnovaBirthday: UI/UX (v0.12)

> Traducción de `ui-ux.md` v0.12. Si difieren, manda la versión en inglés.

Deriva de [product-spec.md](product-spec.md) v0.14. Principios globales, navegación y patrones comunes. El comportamiento exacto de cada pantalla se define en la spec de su etapa.

**Cambios v0.12:** la [spec 12](../../specs/es/12-holidays.md) convierte la pantalla Feriados en un calendario de un año (§2), y agrega a §3 el listado por año, el aviso de feriados oficiales faltantes y el nombre del feriado en Cumpleaños.

**Cambios v0.11:** [spec 11](../../specs/es/11-send-history.md) agrega la pantalla Historial a la §2, entre Plantillas y Ajustes, y dos patrones a la §3: las insignias de resultado de envío, con la causa de un fallo en español en lugar del texto de Resend, y los controles de listado sin filtro de estado.

**Cambios v0.10:** la [spec 09](../../specs/es/09-manual-send.md) pasa Ajustes a la Etapa 3 (§2) y agrega a §3 la confirmación de un reenvío y las etiquetas de envío de la lista de Cumpleaños. El botón de envío está en la página de la felicitación, no en la pantalla Cumpleaños.

**Cambios v0.9:** la [spec 08](../../specs/es/08-birthdays-screen.md) hace de Cumpleaños la página de inicio (§2), con las vistas Día, Semana y Mes. §3 agrega las listas por periodo: sin paginación, navegación por periodo que conserva el filtro de empresa, y un enlace directo cuando una fila tiene una sola acción.

**Cambios v0.8:** §3 agrega la vista previa en vivo: un formulario que cambia una imagen la muestra junto a los campos, hecha por el mismo código que la imagen real ([spec 07](../../specs/es/07-greeting-images.md)).

**Cambios v0.7:** §3 agrega la subida de archivos y las miniaturas: el formulario de plantillas revisa el fondo en el navegador (tipo y tamaño) antes de enviarlo, y el servidor lo revisa otra vez, incluidas las dimensiones; cada listado muestra una miniatura pequeña del archivo; un diálogo pide confirmación antes de que una plantilla nueva o reactivada reemplace a la activa ([BR-14](business-rules.md#br-14-una-plantilla-activa-por-empresa-y-audiencia)); el patrón de borrado también cuenta las plantillas ([spec 06](../../specs/es/06-templates.md)).

**Cambios v0.6:** §3 el patrón «Eliminar / desactivar» agrega el borrado físico ([spec 05](../../specs/es/05-physical-deletion.md)): Eliminar va al final del menú de la fila, después de un separador; el diálogo nombra el elemento, avisa que no se puede deshacer y sugiere Desactivar en una fila activa; una empresa con clientes muestra cuántos se eliminarán y exige escribir su nombre exacto.

**Cambios v0.5:** §3 un listado puede agregar sus propios filtros (el de clientes filtra por mes de nacimiento y por sus dos empresas) en un formulario GET que conserva la búsqueda, el estado y los demás filtros; una empresa con clientes activos rechaza la desactivación con el conteo ([spec 04](../../specs/es/04-clients.md)).

**Cambios v0.4:** §3 la lista y el formulario de empresas cliente siguen los mismos patrones; un campo opcional de varias líneas (notas) guarda un valor vacío como nada, y los controles de listado son componentes compartidos ([spec 03](../../specs/es/03-client-companies.md)).

**Cambios v0.3:** §3 los listados tienen búsqueda en `?q=`, el filtro de estado Activas / Inactivas / Todas en `?status=`, paginación en el servidor de 25 filas en `?page=` y tarjetas en el teléfono; reactivar no pide confirmación ([spec 02](../../specs/es/02-internal-companies.md)).

**Cambios v0.2:** §2 el inicio antes de la Etapa 1 es la página provisional `/`; en móvil el menú lateral se vuelve una barra superior plegable ([spec 01](../../specs/es/01-base-and-auth.md)).

## 1. Principios
- **Primero lo simple:** pocas pantallas, pocas opciones, acciones evidentes. Herramienta interna para un equipo pequeño.
- **Interfaz en español (es-MX).** Los términos salen de la columna en español de [glossary.md](../glossary.md).
- **Pensada primero para escritorio**, usable en el teléfono (las listas pasan a tarjetas apiladas, sin desplazamiento horizontal en formularios).
- **Hecha con componentes de Tailwind CSS + shadcn/ui**, sin diseño propio más allá de los colores y el logo de la marca, si los hay.
- **Nunca perder trabajo por sorpresa:** confirmar las acciones destructivas; conservar los datos del formulario cuando falla la validación.
- **Accesibilidad básica:** etiqueta en cada campo, foco visible, contraste suficiente, uso con teclado.

## 2. Navegación
Menú lateral después del login; en móvil se vuelve una barra superior plegable:

| Menú | Pantalla | Etapa |
|---|---|---|
| — | Iniciar sesión (`/login`) | 0 |
| Cumpleaños | Día / Semana / Mes: los cumpleaños de cada periodo, con enlace a la felicitación ([spec 08](../../specs/es/08-birthdays-screen.md)); el botón de envío está en la página de la felicitación (spec 09) | 3 |
| Clientes | Lista, alta y edición de clientes | 1 |
| Empresas internas | Lista y formulario de empresas internas | 1 |
| Empresas cliente | Lista y formulario de empresas cliente | 1 |
| Plantillas | Plantillas por empresa interna, vista previa | 2 |
| Feriados | Calendario de feriados de un año: agregar (con fecha final para un rango), editar, eliminar y cargar los feriados oficiales de un año (spec 12) | 6 |
| Historial | Historial de envíos (solo lectura): cada intento de correo, con su resultado y, si falló, la causa en español (spec 11) | 4 |
| Importar | Importación de hoja de cálculo | 5 |
| Ajustes | Correo destinatario, un solo campo (spec 09) | 3 |

Inicio después del login (`/`) redirige a **Cumpleaños** (`/birthdays`), primer enlace del menú ([spec 08](../../specs/es/08-birthdays-screen.md)). Por defecto se abre la semana actual.

## 3. Patrones comunes
| Patrón | Regla |
|---|---|
| Listas | Tabla con buscador y filtros arriba: búsqueda por nombre en `?q=`; filtro de estado Activas / Inactivas / Todas en `?status=`, por defecto Activas; paginación en el servidor de 25 filas con Anterior / Siguiente y "Página N de M" (`?page=`); en el teléfono, una tarjeta apilada por fila en lugar de tabla; acciones de la fila en un menú al final; una lista con imágenes muestra primero una miniatura pequeña; todos los listados usan los mismos controles compartidos (búsqueda, filtro, paginación); un listado puede agregar sus propios filtros (por ejemplo mes de nacimiento y empresas en clientes) en la misma URL |
| Listas por periodo (Cumpleaños) | Toda la lista del periodo en una sola página, sin paginación: un corte de página podría ocultar un cumpleaños. Las vistas Día / Semana / Mes y los enlaces Anterior / Hoy / Siguiente conservan el filtro de empresa. Si una fila tiene una sola acción, se muestra como enlace directo ("Ver felicitación"), no en un menú |
| Listas por año (Feriados) | Un año por pantalla, con los enlaces Anterior / Siguiente alrededor del año y sin paginación. El año va en `?year=`; un valor inválido muestra el año actual ([spec 12](../../specs/es/12-holidays.md)) |
| Aviso | Una línea arriba de Cumpleaños y Feriados cuando faltan los feriados oficiales de un año, con un enlace a ese año en Feriados. Desaparece al cargar el año ([spec 12](../../specs/es/12-holidays.md)) |
| Nombre del feriado | En un día de la lista de Cumpleaños que es feriado, su nombre aparece como «Feriado: <nombre>» junto al encabezado del día. Se ajusta en el teléfono ([spec 12](../../specs/es/12-holidays.md)) |
| Formularios | Una columna; campos obligatorios marcados; validación con Zod en el servidor, mostrada junto a cada campo; botones Guardar / Cancelar abajo; un campo opcional de texto se guarda vacío como nada (`null`), nunca como cadena vacía |
| Subida de archivos | Las reglas (formato, tamaño, dimensiones) se escriben debajo del campo. El navegador revisa tipo y tamaño antes de enviar; el servidor repite las revisiones y además lee las dimensiones. Tras un error se conservan los valores escritos y el archivo elegido. En un formulario de edición se muestra el archivo actual, y uno nuevo es opcional |
| Reemplazo | Cuando una plantilla nueva o reactivada desactivaría la activa de la misma empresa y audiencia, un diálogo nombra esa plantilla y pide confirmar. Cancelar deja el formulario como está ([BR-14](business-rules.md#br-14-una-plantilla-activa-por-empresa-y-audiencia)) |
| Eliminar / desactivar | Desactivar pide un diálogo de confirmación que nombra el elemento; se bloquea con una explicación cuando aplica [BR-12](business-rules.md#br-12-desactivación-de-empresas). Reactivar no pide confirmación. **Eliminar** (permanente) va al final del menú de la fila, después de un separador, con estilo destructivo. Su diálogo nombra el elemento y dice que no se puede deshacer; en una fila activa sugiere Desactivar. Una empresa con clientes o plantillas muestra cuántos de cada uno se eliminarán y exige escribir su nombre exacto |
| Reenvío | Un cumpleaños que ya se envió pide confirmación antes del siguiente envío: el diálogo indica la fecha y hora del último envío y su destinatario. Cancelar no envía nada, y la página de la felicitación conserva su estado. El texto del botón cambia a "Volver a enviar" ([spec 09](../../specs/es/09-manual-send.md)). |
| Respuesta | Toast para éxito; mensaje en línea para errores que el usuario puede corregir |
| Estado vacío | Texto corto más la acción principal (ej. "No hay clientes. Agregar cliente") |
| Cargando | Skeletons en listas; botón deshabilitado con indicador al enviar |
| Vista previa en vivo | Un formulario que cambia una imagen muestra la vista previa junto a sus campos (la página Textos, [spec 07](../../specs/es/07-greeting-images.md)). La vista previa sale del mismo código del servidor que la imagen real, se pide 400 ms después del último cambio, y una respuesta vieja nunca reemplaza a una nueva. Los valores que no pasan la validación muestran su error y no hacen ninguna petición. |
| Errores | Mensaje amable en español, sin detalle técnico; el detalle va a los logs del servidor |
| Resultado de envío | Una fila de un historial de envíos muestra la insignia **Enviado** o **Fallido**. Una fila fallida muestra su causa en español debajo de la insignia, nunca el texto de error de Resend; el error original se queda en la base de datos ([spec 11](../../specs/es/11-send-history.md)). |
| Etiquetas de estado | Activo / Inactivo; Enviado / Fallido; Oficial / Empresa; en la lista de Cumpleaños, Enviada / Envío fallido junto a las etiquetas de aviso ([spec 09](../../specs/es/09-manual-send.md)) |

## 4. Formatos
| Elemento | Formato | Ejemplo |
|---|---|---|
| Fechas en la UI | `d 'de' MMMM` o `dd/MM/yyyy` (es-MX) | 9 de diciembre · 09/12/2026 |
| Cumpleaños sin edad | solo día y mes | 9 de diciembre |
| Horas | 24 h, hora de México | 08:00 |
| Nombres | Como se capturaron; nunca se cambian automáticamente | — |

## 5. Detalle de pantallas
Cada spec de etapa describe sus pantallas: campos, filtros, estados (vacío, cargando, error) y acciones. Este documento se actualiza cuando una spec introduce un patrón nuevo.
