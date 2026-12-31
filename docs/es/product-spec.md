[English](../product-spec.md) · **Español**

# InnovaBirthday: Spec del producto (v0.15)

> Traducción de `product-spec.md` v0.15. Si difieren, manda la versión en inglés.

> Método: desarrollo guiado por specs (ver [process.md](process.md)). Este documento define el alcance global y las etapas. Cada etapa se construye con una o más specs numeradas en `specs/`. Todo cambio de alcance se refleja primero aquí.

**Cambios v0.15:** la Etapa 6 registra el calendario de feriados de la [spec 12](../../specs/es/12-holidays.md): una pantalla Feriados por año; los feriados oficiales son los días de descanso obligatorio de la ley, cargados una vez por año con un botón en lugar de precargarse para todos los años; un aviso en Cumpleaños y en Feriados cuando falta un año; y el nombre del feriado en la lista de Cumpleaños. La etapa sigue `Parcialmente definida`, porque el saludo y su recuperación están en `13-daily-greeting`.

**Cambios v0.14:** la Etapa 4 queda definida. La [spec 11](../../specs/es/11-send-history.md) decide el historial de envíos: una pantalla Historial de solo lectura con una fila por intento, búsqueda por cliente, filtros por resultado y tipo, la causa de cada fallo en español y un enlace a su felicitación o a su periodo. La base de datos no cambia.

**Cambios v0.13:** la Etapa 4 se divide en dos specs. La [spec 10](../../specs/es/10-summaries.md) decide el contenido de los resúmenes semanal y mensual, sus dos intentos adicionales y la tarea programada diaria; el historial de envíos va en `11-send-history`. Todos los correos automáticos se envían a las 11:00, hora de México, en lugar de las 8:00.

**Cambios v0.12:** la Etapa 3 queda definida por la [spec 09](../../specs/es/09-manual-send.md): el envío manual desde la página de la felicitación, el historial de envíos y la pantalla de Ajustes (el correo destinatario), que pasa aquí desde la Etapa 4. Un reenvío pide confirmación. Se cierran las dos preguntas abiertas de la Etapa 3.

**Cambios v0.11:** la Etapa 3 se divide en dos specs. La [spec 08](../../specs/es/08-birthdays-screen.md) es la pantalla "Cumpleaños", con las vistas día, semana y mes y sin correo; el envío va en `09-manual-send`. Desde esa pantalla, la felicitación lleva el año del cumpleaños.

**Cambios v0.10:** la Etapa 2 queda definida por la [spec 07](../../specs/es/07-greeting-images.md): cada plantilla fija sus propios textos en una página Textos con vista previa, la felicitación también muestra el año de la felicitación, y la pregunta de la fuente queda cerrada.

**Cambios v0.9:** la Etapa 2 queda parcialmente definida: los fondos son de 1700 × 1100 píxeles desde Canva, la felicitación muestra el nombre completo y el día y mes del cumpleaños, y cada empresa tiene una plantilla activa por audiencia ([spec 06](../../specs/es/06-templates.md), [BR-14](business-rules.md#br-14-una-plantilla-activa-por-empresa-y-audiencia)). La pregunta de los fondos sale de la §7; la fuente queda abierta para la spec 07. Eliminar una empresa elimina también sus plantillas ([BR-13](business-rules.md#br-13-borrado-lógico)). La [hoja de ruta](roadmap.md) divide la Etapa 2 en `06-templates` y `07-greeting-images` y renumera una posición más las specs previstas después de ellas.

**Cambios v0.8:** la Etapa 1 suma el borrado físico junto a la desactivación ([spec 05](../../specs/es/05-physical-deletion.md)). Desactivar sigue siendo la acción por defecto; una empresa con clientes activos sigue sin poder desactivarse hasta reasignarlos; una empresa se puede eliminar con sus clientes tras una confirmación ([BR-12](business-rules.md#br-12-desactivación-de-empresas), [BR-13](business-rules.md#br-13-borrado-lógico)). La [hoja de ruta](roadmap.md) agrega la spec `05-physical-deletion` y renumera una posición más las specs previstas después de ella.

**Cambios v0.7:** se pasa al inglés (versión principal) con copia en español; el glosario pasa a [glossary.md](../glossary.md); las reglas detalladas pasan a [business-rules.md](business-rules.md); el detalle de los correos pasa a [emails.md](emails.md); el orden de construcción pasa a [roadmap.md](roadmap.md); nuevas preguntas abiertas sobre reenvíos manuales y fechas de nacimiento sin año.

**Cambios v0.6:** se confirman los resúmenes mensual y semanal como correos separados; los feriados (oficiales más propios de la empresa); un correo diario único con todas las felicitaciones; hora de envío 8:00, hora de México.

## 1. Contexto y problema
Hoy el flujo es manual: buscar fechas en Excel → duplicar plantilla en Canva cambiando datos → enviar por correo o WhatsApp. Consume tiempo, depende de una persona y se puede olvidar un cumpleaños.

## 2. Objetivo
Sistema interno que centraliza clientes y cumpleaños, genera la imagen de felicitación automáticamente y la envía el mismo día a una persona designada, quien la reenvía al cliente. Los resúmenes periódicos ayudan a anticipar la carga.

## 3. Glosario
Ver [glossary.md](../glossary.md) (español ↔ inglés ↔ identificadores de código).

Ejemplo: Cliente 1 → Empresa interna A; Cliente 2 → Empresa interna B. Cliente 1 y Cliente 3 pueden compartir la misma empresa cliente.

## 4. Alcance del MVP
- Login (acceso interno)
- Gestión de empresas internas, empresas cliente y clientes (agregar, ver, modificar, eliminar)
- Plantillas de imagen por empresa interna (Mujer / Hombre / Universal)
- Generación de imágenes de felicitación con librerías
- Envío manual de la felicitación desde el sistema
- Envío automático: resumen mensual, resumen semanal y felicitación diaria (con cobertura de fines de semana y feriados), siempre a un único destinatario
- Calendario de feriados
- Importación de hoja de cálculo sencilla
- Pantallas sencillas

**Fuera del MVP:** envío directo y automático al cliente (correo y WhatsApp), editor visual de plantillas, roles y permisos avanzados, reportes, dominio propio de correo.

## 5. Etapas
Estado: **Definida** = suficiente para escribir su(s) spec(s). **Parcialmente definida** = hay decisiones pero quedan preguntas abiertas. **Por detallar** = requiere su propia sesión de aclaración. El orden de construcción y las specs de cada etapa están en [roadmap.md](roadmap.md).

### Etapa 0: Base y acceso (Definida)
Proyecto Next.js, Supabase y despliegue en Vercel. Login con correo y contraseña, rutas protegidas, sin registro público.

### Etapa 1: Catálogos y clientes (Definida)
CRUD de empresas internas, empresas cliente y clientes.
- Campos del cliente: nombre, correo, teléfono, fecha de cumpleaños, género (mujer / hombre / no especificado), empresa interna (obligatoria, una sola), empresa cliente (opcional), notas, activo.
- Lista con búsqueda y filtros por empresa interna, empresa cliente y mes de cumpleaños.
- Desactivar es la acción por defecto (borrado lógico); una empresa con clientes activos no se puede desactivar hasta reasignarlos ([BR-12](business-rules.md#br-12-desactivación-de-empresas)). También hay borrado físico: al eliminar una empresa se eliminan también sus clientes, tras una confirmación que muestra cuántos son ([BR-13](business-rules.md#br-13-borrado-lógico)).
- Validación de correo y fecha.

### Etapa 2: Plantillas e imágenes de felicitación (Definida)
Plantillas por empresa interna con audiencia Mujer / Hombre / Universal (ej. Empresa interna A: Mujer y Hombre; Empresa interna B: Universal). Generación de la imagen con el nombre del cliente sobre la plantilla elegida. Regla de selección: [BR-06](business-rules.md#br-06-selección-de-plantilla).
Decidido en la [spec 06](../../specs/es/06-templates.md): los fondos se diseñan en Canva a 1700 × 1100 píxeles, se exportan sin el nombre ni la fecha del cliente, y se suben como PNG o JPG de 4 MB como máximo. Cada empresa interna tiene como máximo una plantilla activa por audiencia ([BR-14](business-rules.md#br-14-una-plantilla-activa-por-empresa-y-audiencia)). La felicitación muestra el nombre completo del cliente, el día y mes del cumpleaños, y el año de la felicitación (nunca el año de nacimiento).

Decidido en la [spec 07](../../specs/es/07-greeting-images.md): cada plantilla tiene sus propios ajustes de texto (fuente, tamaño, color, mayúsculas, centro y ancho máximo), que se fijan en una página Textos con vista previa. Las fuentes son Raleway negrita, Montserrat media y negrita, y Square Peg, que reemplaza el nombre manuscrito de un diseño. Una plantilla sin textos no genera felicitaciones. Un nombre largo primero baja de tamaño y luego pasa a dos líneas; un texto que aun así no cabe se rechaza, nunca se corta.

### Etapa 3: Envío manual y ajustes (Definida)
Pantalla "Cumpleaños" (Día / Semana / Mes), decidida en la [spec 08](../../specs/es/08-birthdays-screen.md): los cumpleaños de cada periodo, agrupados por día, con un enlace a cada felicitación. El envío se decide en la [spec 09](../../specs/es/09-manual-send.md): un botón de envío en la página de la felicitación, junto a la imagen. El correo va al destinatario configurado en Ajustes, con la imagen adjunta; cada intento queda registrado, y un reenvío pide confirmación. Ajustes es una pantalla con un solo campo, el correo destinatario. Correo: [emails.md](emails.md#e1-felicitación-manual).

### Etapa 4: Resúmenes mensual y semanal e historial (Definida)
La etapa se divide en dos specs: la [spec 10](../../specs/es/10-summaries.md) son los resúmenes, y `11-send-history` el historial de envíos.

Dos correos separados, ambos a las 11:00, hora de México ([emails.md](emails.md), [BR-09, BR-10](business-rules.md#br-09-resumen-mensual)):
- **Resumen mensual:** el día 1 de cada mes, con cuántos clientes cumplen años en el mes, desglosado por semana y empresa interna, con el nombre y el cumpleaños de cada cliente.
- **Resumen semanal:** cada lunes, con los cumpleaños de esa semana (lunes a domingo), con sus dos empresas, si la felicitación ya se envió, y un aviso cuando no se puede generar.
- No se duplican y no se envían si no hay cumpleaños. Se envían aunque el día sea feriado o fin de semana, porque son informativos.
- Un resumen sin envío exitoso se intenta otra vez en los dos días siguientes.
- Historial de envíos (solo lectura), en `11-send-history`.

*A detallar:* la pantalla del historial de envíos.

### Etapa 5: Importación de hoja de cálculo (Por detallar)
Carga de .xlsx/.csv con mapeo de columnas, vista previa, manejo de duplicados y resumen final.
*A detallar:* formato y columnas del Excel real, cómo se resuelven las empresas (internas y cliente) desde el archivo, reglas de duplicados, filas sin año de nacimiento.

### Etapa 6: Felicitación diaria automática y calendario de feriados (Parcialmente definida)
El sistema genera y envía la felicitación el mismo día del cumpleaños.
- Corre cada día a las 11:00, hora de México, y **solo envía en día hábil** ([BR-01](business-rules.md#br-01-día-hábil)).
- Cada día hábil cubre los cumpleaños de ese día **más los de los días no hábiles que le siguen**, hasta el próximo día hábil ([BR-03](business-rules.md#br-03-cobertura-diaria)).
- **Un solo correo por ejecución** con todas las felicitaciones del día (imágenes adjuntas). Si no hay nada que cubrir, no se envía correo ([emails.md](emails.md#e2-felicitación-diaria)).
- Si falta plantilla o hay un error, queda en el historial y el correo lo indica.
- Un cumpleaños nunca se envía dos veces, incluidos los envíos manuales ([BR-07](business-rules.md#br-07-sin-envíos-dobles)).
- **Calendario de feriados** editable desde una pantalla, un año a la vez, con dos tipos: oficiales de México (los días de descanso obligatorio de la ley, cargados cada año) y propios de la empresa (los agrega el administrador) ([BR-02](business-rules.md#br-02-feriados)).
- Los cumpleaños del 29 de febrero se tratan como 28 de febrero en años no bisiestos ([BR-05](business-rules.md#br-05-29-de-febrero)).

*A detallar:* contenido del correo diario (cómo se presenta cada cliente cuando hay varios), qué hacer si falla el proceso un día completo (recuperación). Si en el futuro se prefiere un correo por cliente, es un cambio de esta etapa.

### Post-MVP
Envío directo al cliente (correo y WhatsApp), dominio propio de correo, un correo por cliente si se prefiere.

## 6. Decisiones tomadas
- Dos entidades separadas: empresas internas y empresas cliente. No hay sub-empresas.
- Un cliente pertenece a una sola empresa interna (obligatoria); la empresa cliente es opcional.
- La empresa interna del cliente determina la plantilla.
- Cada plantilla tiene sus propios ajustes de texto; no hay una sola fuente para todas las felicitaciones.
- El año de la felicitación es el año actual en Ciudad de México, nunca el año de nacimiento. Desde la pantalla "Cumpleaños" es el año del cumpleaños ([spec 08](../../specs/es/08-birthdays-screen.md)).
- Envío automático en tres niveles: resumen mensual (día 1), resumen semanal (lunes) y felicitación diaria el mismo día del cumpleaños.
- El resumen mensual (con desglose por semana) y el semanal son correos separados. Cada uno tiene dos intentos más, en los dos días siguientes ([spec 10](../../specs/es/10-summaries.md)).
- La felicitación diaria se envía solo en días hábiles y cubre los fines de semana y feriados que le siguen.
- Día hábil = lunes a viernes que no es feriado.
- Feriados: oficiales de México más días propios de la empresa.
- Un solo correo diario con todas las felicitaciones del día.
- Hora de envío de todos los correos automáticos: 11:00, hora de México.
- Correo con Resend en plan gratuito, sin dominio propio por ahora; todo va a un único destinatario interno que reenvía.
- Las columnas del Excel y el detalle de imágenes se definen en sus etapas.

## 7. Preguntas abiertas (por etapa)
- **Etapa 5:** ¿Qué columnas trae hoy el Excel?
- **Etapa 5:** ¿Qué pasa con las filas cuya fecha de nacimiento no tiene año? Hoy `birth_date` es obligatorio ([database.md](database.md)).
- **Etapa 6:** ¿Qué hacer si falla el proceso un día completo? (hoy: historial y envío manual)
- **Transversal:** ¿Cuántos clientes y usuarios internos habrá, aproximadamente? (se necesita antes de elegir plan de Vercel y Resend)
