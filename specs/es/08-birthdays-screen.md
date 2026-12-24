[English](../08-birthdays-screen.md) · **Español**

# SPEC 08 — Pantalla de cumpleaños

> Traducción de `specs/08-birthdays-screen.md`. Si difieren, manda la versión en inglés.

> **Status:** Implementada
> **Depende de:** SPEC 04, SPEC 06, SPEC 07
> **Fecha:** 2026-12-23
> **Objetivo:** Permitir a los usuarios con sesión ver qué clientes activos cumplen años en un día, una semana o un mes, y abrir la felicitación de cada uno con el año de ese cumpleaños.

## Por qué existe esta spec

Abre la etapa 3 ([roadmap](../../docs/es/roadmap.md)). El roadmap tenía prevista una sola spec, `08-manual-send`, con cuatro áreas: la pantalla, el correo, el historial de envíos y el destinatario. Esta spec toma solo la pantalla. Es útil sin correo, porque la felicitación ya se puede descargar, y no espera a la cuenta de Resend. El envío va en `09-manual-send`.

También corrige un caso que la spec 07 dejó abierto. La felicitación imprime el año en curso. En diciembre de 2026, la felicitación de un cliente que cumple años el 2 de enero diría "2 de enero de 2026". Desde esta pantalla dice 2027.

## Alcance

**Incluye:**

- La sección **Cumpleaños** en `/birthdays`, la primera del menú lateral.
- `/` redirige a `/birthdays`, que pasa a ser la pantalla de inicio después de entrar.
- Tres vistas: **Día**, **Semana** (de lunes a domingo) y **Mes** (del día 1 al último). La semana y el mes incluyen los días que ya pasaron. La vista inicial es la semana actual.
- Navegación al periodo anterior y al siguiente, y un botón **Hoy** que vuelve al periodo que contiene el día de hoy.
- Cumpleaños agrupados por día, con el día de hoy resaltado.
- Un filtro por empresa interna, que se conserva al cambiar de vista o de periodo.
- Una etiqueta "Sin plantilla" o "Sin textos" en cada cliente cuya felicitación no se puede generar por ese motivo.
- **Ver felicitación** en cada cliente. Abre la página de felicitación de la spec 07 con el año de ese cumpleaños y un enlace para volver a la misma vista.
- La página de felicitación y su ruta de imagen aceptan un año. Sin él, usan el año en curso, como hasta ahora.
- Actualización de los documentos globales que cambia esta spec, con sus copias en `docs/es/`.

**Fuera de alcance (para specs futuras):**

- Enviar la felicitación por correo, el historial de envíos, el ajuste del destinatario y el aviso de "ya enviado" (`09-manual-send`).
- Marcar días hábiles, fines de semana o feriados (`11-holidays`).
- Búsqueda por nombre y filtro por empresa cliente. La pantalla Clientes ya los tiene.
- Miniaturas de las felicitaciones en la lista, o un diálogo para verlas.
- Revisar en la lista si un nombre cabe o si existe el archivo de fondo. La página de felicitación muestra esos errores.
- Una cuadrícula de calendario.
- Mostrar la edad o el año de nacimiento.
- Exportar la lista, o descargar varias felicitaciones a la vez.

## Modelo de datos

No cambia ninguna tabla ni columna, y no hay migraciones. La consulta usa la columna generada `clients.birth_month` (spec 04).

### Parámetros de la URL

`/birthdays?view=week&date=2026-12-23&internalCompany=<uuid>`

| Parámetro | Valores | Si falta o no es válido |
|---|---|---|
| `view` | `day`, `week`, `month` | `week` |
| `date` | Una fecha real `YYYY-MM-DD`, con año de 2000 a 2100. Cualquier fecha dentro del periodo | Hoy en México |
| `internalCompany` | UUID | Todas las empresas |

`/clients/[id]/greeting?year=2027&view=week&date=2026-12-28&internalCompany=<uuid>`

- `year` es el año del cumpleaños, un número entero de 2000 a 2100. Si falta o no es válido, se usa el año en curso en México.
- `view`, `date` e `internalCompany` solo sirven para armar el enlace de regreso. Sin un `view` válido, el enlace no se muestra. Es lo que pasa cuando la página se abre desde Clientes.

`/clients/[id]/greeting/image?year=2027&download=1` sigue la misma regla para `year`.

### Funciones de dominio

Puras, en `src/lib/domain/`, con pruebas:

```ts
// birthday-period.ts
type BirthdayView = "day" | "week" | "month";
type BirthdayPeriod = { from: string; to: string };          // YYYY-MM-DD, both included
getPeriod(view: BirthdayView, date: string): BirthdayPeriod
shiftDate(view: BirthdayView, date: string, step: -1 | 1): string
monthsInPeriod(period: BirthdayPeriod): number[]             // 1 to 12, without repeats

// birthdays.ts
birthdayInYear(birthDate: string, year: number): string      // BR-05
birthdayInPeriod(birthDate: string, period: BirthdayPeriod): string | null   // BR-04
groupByBirthday<T extends { birth_date: string }>(clients: T[], period: BirthdayPeriod):
  { date: string; clients: T[] }[]

// birthday-labels.ts
periodTitle(view: BirthdayView, period: BirthdayPeriod): string
dayHeading(date: string): string                             // "Lunes 28 de diciembre"

// template-selection.ts (added)
templateWarning(gender: Gender, activeTemplates: { audience: Audience; config: unknown }[]):
  "no-template" | "no-texts" | null
```

Reglas:

- Las cuentas con fechas usan fechas UTC construidas a partir del texto, nunca la zona horaria del servidor.
- `shiftDate` avanza o retrocede 1 día o 7 días. Para un mes devuelve el día 1 del mes anterior o siguiente, así que el 31 de enero nunca se salta febrero.
- `birthdayInYear("1992-02-29", 2027)` es `2027-02-28`; para 2028 es `2028-02-29`.
- `birthdayInPeriod` prueba los años de `from` y de `to`, porque una semana puede abarcar dos años. Una fecha igual o anterior a la de nacimiento no es un cumpleaños.
- `groupByBirthday` devuelve solo los días con cumpleaños, en orden de fecha. Dentro de un día conserva el orden recibido.
- `templateWarning` usa `selectTemplate` y `parseTemplateConfig`, las mismas funciones que la felicitación real ([BR-06](../../docs/es/business-rules.md#br-06-selección-de-plantilla)).
- `birthday-labels.ts` usa la lista `MONTHS` de `greeting-text.ts`, que pasa a exportarse.

### Parámetros de cumpleaños

`src/lib/birthday-params.ts`, puro, con pruebas:

```ts
parseView(raw): BirthdayView | undefined                     // each caller decides the default
parseDate(raw, today: string): string
parseBirthdayYear(raw, currentYear: number): number
buildBirthdaysHref({ view, date, internalCompany? }): string
buildGreetingHref(clientId, year, { view, date, internalCompany? }): string
```

`parseCompanyParam` existe hoy en dos páginas, `clients/page.tsx` y `templates/page.tsx`. Esta pantalla sería la tercera copia, así que pasa a `src/lib/list-params.ts` con sus pruebas, y las tres páginas la importan.

### Acceso a datos

```ts
// src/lib/db/clients.ts
listBirthdayClients({ months: number[], internalCompany?: string }): Promise<ClientRow[]>

// src/lib/db/templates.ts
listAllActiveTemplates(): Promise<Pick<Tables<"templates">, "internal_company_id" | "audience" | "config">[]>
```

`listBirthdayClients` devuelve los clientes activos ([BR-11](../../docs/es/business-rules.md#br-11-solo-clientes-activos)) cuyo `birth_month` está en `months`, ordenados por `full_name`. La página conserva después los que cumplen años dentro del periodo. A quien nació el 29 de febrero siempre se le felicita en febrero, así que filtrar por mes nunca lo pierde.

Supabase devuelve 1000 filas como máximo (`max_rows`). La consulta pide también el conteo exacto y lanza un error si es mayor que las filas recibidas. Nunca se omite un cumpleaños sin avisar.

### Año de la felicitación

`src/lib/greetings.ts`: `prepareGreeting(client, year)` y `generateGreeting(client, year)` reciben el año en lugar de llamar a `greetingYear()`. La página y la ruta de imagen lo leen con `parseBirthdayYear(raw, greetingYear())`. La vista previa de Textos no cambia.

El año no cambia el día del texto: un cliente nacido el 29 de febrero recibe "29 de febrero de 2027" y aparece en el 28 de febrero de la lista ([BR-05](../../docs/es/business-rules.md#br-05-29-de-febrero)).

### Pantalla

De arriba abajo:

1. Título "Cumpleaños".
2. Los enlaces de vista Día, Semana y Mes, con el actual resaltado. Cambiar de vista conserva la fecha.
3. Los botones "Anterior", "Hoy" y "Siguiente", y el título del periodo.
4. El filtro por empresa interna: un formulario GET como el de Plantillas, que conserva `view` y `date`. Ofrece las empresas internas activas.
5. El número de cumpleaños y después un bloque por día. Su encabezado es `dayHeading`; el de hoy lleva además la etiqueta "Hoy" y un borde resaltado.

Cada cliente muestra el nombre completo, la empresa interna, la empresa cliente si tiene, la etiqueta de aviso si corresponde y el enlace "Ver felicitación". En el teléfono cada cliente es una tarjeta apilada. La lista no tiene páginas: siempre muestra el periodo completo.

### Texto de la interfaz (español)

| Dónde | Texto |
|---|---|
| Menú y título de la página | "Cumpleaños" |
| Vistas | "Día", "Semana", "Mes" |
| Navegación | "Anterior", "Hoy", "Siguiente" |
| Título del periodo, día | "Miércoles 23 de diciembre de 2026" |
| Título del periodo, semana | "Del 21 al 27 de diciembre de 2026" · "Del 30 de noviembre al 6 de diciembre de 2026" · "Del 28 de diciembre de 2026 al 3 de enero de 2027" |
| Título del periodo, mes | "Diciembre de 2026" |
| Filtro | "Empresa interna", "Todas las empresas", "Filtrar" |
| Conteo | "N cumpleaños" (la misma palabra para 1) |
| Etiquetas | "Hoy" · "Sin plantilla" · "Sin textos" |
| Enlace del cliente | "Ver felicitación" |
| Vacío, sin filtro | "No hay cumpleaños este día." · "No hay cumpleaños esta semana." · "No hay cumpleaños este mes." |
| Vacío, con filtro | "No hay cumpleaños de esta empresa en este periodo." |
| Página de felicitación, enlace de regreso | "Volver a Cumpleaños" |

### Estructura resultante

```
src/
  app/(app)/
    page.tsx                                redirige a /birthdays
    layout.tsx                              + "Cumpleaños", primero en el menú
    birthdays/
      page.tsx, loading.tsx
      _components/
        period-nav.tsx                      vistas, Anterior / Hoy / Siguiente, título
        birthday-filter.tsx                 filtro por empresa interna
        birthday-list.tsx                   bloques por día, filas de clientes y etiquetas
    clients/
      page.tsx                              importa parseCompanyParam
      [id]/greeting/page.tsx                + año y enlace de regreso
      [id]/greeting/image/route.ts          + año
    templates/page.tsx                      importa parseCompanyParam
  lib/
    birthday-params.ts, birthday-params.test.ts
    list-params.ts, list-params.test.ts     + parseCompanyParam
    greetings.ts, greetings.test.ts         el año como parámetro
    domain/
      birthday-period.ts, birthdays.ts, birthday-labels.ts     cada uno con su .test.ts
      template-selection.ts, template-selection.test.ts        + templateWarning
      greeting-text.ts                      exporta MONTHS
    db/
      clients.ts                            + listBirthdayClients
      templates.ts                          + listAllActiveTemplates
```

## Plan de implementación

1. **Periodos y cumpleaños.** Crear `birthday-period.ts` y `birthdays.ts` con pruebas. Las pruebas cubren: la semana de un lunes, un miércoles y un domingo; una semana entre dos meses y entre dos años; febrero de un año bisiesto y de uno no bisiesto; el cambio de mes desde el 31 de enero; la tabla de BR-05; el caso del 2 de enero de BR-04; una fecha anterior al nacimiento. Verificar: `npm test` pasa.
2. **Textos, aviso y parámetros.** Crear `birthday-labels.ts` y `birthday-params.ts`, agregar `templateWarning` y mover `parseCompanyParam`, todo con pruebas. Las pruebas incluyen cada título de periodo de Texto de la interfaz, la tabla de BR-06 y valores no válidos en la URL. Verificar: `npm test` pasa, y los filtros de Clientes y Plantillas funcionan igual que antes.
3. **Año de la felicitación.** Cambiar `prepareGreeting`, `generateGreeting`, la página de felicitación y la ruta de imagen. Verificar: `?year=2027` muestra 2027 en la página y en el archivo descargado; sin él, o con `?year=abc`, aparece el año en curso.
4. **Acceso a datos y lista.** Agregar `listBirthdayClients` y `listAllActiveTemplates`. Crear `/birthdays` con sus bloques por día, conteo, etiquetas, estados vacíos y skeleton. Verificar: con los datos de prueba, `/birthdays?view=month&date=2027-02-01` muestra 4 cumpleaños: tres el 15 de febrero y "Cliente de prueba 14" el 28 de febrero.
5. **Navegación y filtro.** Crear `period-nav.tsx` y `birthday-filter.tsx`. Verificar: ir de diciembre de 2026 a enero de 2027 y volver con "Hoy"; filtrar por "Empresa interna 02" y cambiar de vista y de periodo sin perder el filtro.
6. **Enlace a la felicitación y regreso.** Agregar "Ver felicitación" con `buildGreetingHref`, y "Volver a Cumpleaños" en la página de felicitación. Verificar: abrir una felicitación de enero de 2027 desde diciembre de 2026, ver el año 2027 y volver a la misma vista, fecha y filtro. Desde Clientes, el enlace de regreso no aparece.
7. **Inicio y menú.** Agregar el enlace del menú y la redirección desde `/`. Verificar: después de entrar se abre la semana actual.
8. **Documentación.** Actualizar cada documento y su copia en `docs/es/`, subiendo la versión y agregando una línea de "Cambios":
   - `docs/product-spec.md`: la etapa 3 registra lo que decide esta spec y que se divide en dos specs. En §6, el año de la felicitación es el del cumpleaños cuando se abre desde Cumpleaños.
   - `docs/business-rules.md`: BR-15 (el año de la felicitación) y una nueva BR-16 con los periodos de la pantalla.
   - `docs/architecture.md`: carpetas de §3.
   - `docs/ui-ux.md`: §2 (el inicio es Cumpleaños; vistas Día, Semana, Mes) y §3 (listas por periodo: sin páginas, navegación entre periodos y un enlace directo cuando la fila tiene una sola acción).
   - `docs/roadmap.md`: la etapa 3 tiene `08-birthdays-screen` y `09-manual-send`; las specs planeadas después suben en uno (`10-summaries-history-settings`, `11-holidays`, `12-daily-greeting`, `13-import`). La cuenta de Resend y la política de reenvíos bloquean solo la `09`.
   - `docs/database.md`: la pregunta abierta que menciona `08-manual-send` pasa a mencionar `09-manual-send`.
   - `docs/glossary.md`: el año en "Felicitación". Este archivo es bilingüe y no tiene copia.

   Verificar: las copias en español coinciden con las de inglés, y ninguna spec planeada conserva su número anterior fuera de las líneas de "Cambios".

## Criterios de aceptación

- [ ] `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` pasan en local, y el workflow de CI pasa en el pull request.
- [x] Después de entrar, y al abrir `/`, el usuario llega a `/birthdays` con la semana actual.
- [x] "Cumpleaños" es el primer enlace del menú lateral, en escritorio y en móvil.
- [x] "Semana" abarca de lunes a domingo y "Mes" del día 1 al último, incluidos los días que ya pasaron.
- [x] "Anterior" y "Siguiente" se mueven un día, una semana o un mes según la vista. "Hoy" vuelve al periodo que contiene el día de hoy y conserva la vista.
- [x] Desde diciembre de 2026, "Siguiente" en la vista de mes muestra "Enero de 2027".
- [x] La semana del 2026-12-28 muestra el título "Del 28 de diciembre de 2026 al 3 de enero de 2027" e incluye a un cliente nacido el 1990-01-02, en "Sábado 2 de enero".
- [x] "Ver felicitación" de ese cliente muestra una imagen con "2 de enero de 2027", y "Descargar" guarda la misma imagen.
- [x] Al abrir la felicitación de ese cliente desde Clientes aparece el año en curso y no aparece "Volver a Cumpleaños".
- [x] "Volver a Cumpleaños" regresa a la misma vista, fecha y filtro de empresa.
- [x] Con los datos de prueba, febrero de 2027 muestra a "Cliente de prueba 14" (nacido el 1992-02-29) el 28 de febrero, y febrero de 2028 lo muestra el 29.
- [x] Los clientes inactivos no aparecen.
- [ ] El bloque de hoy tiene la etiqueta "Hoy", según la fecha en México y no la del servidor.
- [x] El filtro de empresa muestra solo clientes de esa empresa y se conserva al cambiar de vista y de periodo.
- [x] Un cliente cuya empresa no tiene plantilla para él muestra "Sin plantilla". Uno cuya plantilla elegida no tiene textos muestra "Sin textos". Los demás no muestran etiqueta.
- [ ] Cada vista muestra su propio mensaje de vacío, y uno distinto cuando hay filtro.
- [x] Un `view`, `date`, `internalCompany` o `year` no válido usa su valor predeterminado, sin página de error.
- [x] No aparece ninguna edad ni año de nacimiento en la pantalla.
- [x] `/birthdays` sin sesión redirige a `/login`.
- [x] En una pantalla de ancho de teléfono la lista muestra tarjetas apiladas y nada se desplaza de lado.
- [x] `npm test` cubre todas las funciones de Funciones de dominio y Parámetros de cumpleaños, además de `parseCompanyParam`.
- [x] Cada módulo creado o cambiado y cada símbolo exportado tiene su comentario TSDoc (sin contar `src/components/ui/`).
- [x] Los documentos del paso 8 y sus copias en `docs/es/` están actualizados.

## Decisiones

Lo marcado con *(decisión mía)* no se preguntó durante la definición y conviene revisarlo al leer esta spec.

- **Sí:** dividir la etapa 3 en la pantalla (esta spec) y el envío (`09-manual-send`). **No:** una sola spec, que mezcla cuatro áreas y espera a la cuenta de Resend.
- **Sí:** semanas y meses de calendario completos, con los días pasados. Coinciden con los resúmenes ([BR-09](../../docs/es/business-rules.md#br-09-resumen-mensual), [BR-10](../../docs/es/business-rules.md#br-10-resumen-semanal)) y muestran un cumpleaños que se pasó. **No:** solo de hoy en adelante. **No:** los próximos 7 y 30 días, que no coinciden con los resúmenes.
- **Sí:** periodos anteriores y siguientes. **No:** solo el actual, que oculta enero hasta que empieza.
- **Sí:** la felicitación lleva el año del cumpleaños cuando se abre desde esta pantalla. **No:** siempre el año en curso, que es incorrecto para las felicitaciones de enero preparadas en diciembre.
- **Sí:** desde Clientes la felicitación conserva el año en curso, porque no hay una fecha de cumpleaños de la cual tomarlo.
- **Sí:** la página de felicitación que ya existe. **No:** un diálogo, que es una segunda forma de ver lo mismo. **No:** miniaturas, porque cada imagen se genera al pedirla y un mes completo cargaría lento.
- **Sí:** etiquetas cuando falta la plantilla o faltan los textos, para corregirlo antes del cumpleaños. Cuestan una consulta más. **No:** revisar que cada nombre quepa, porque obliga a medir todos los textos en cada visita.
- **Sí:** solo el filtro de empresa interna. **No:** búsqueda y empresa cliente, que ya están en Clientes.
- **Sí:** la semana como vista inicial. **No:** el día, que muchas veces está vacío. **No:** el mes, donde cuesta más encontrar lo de hoy.
- **Sí:** la primera vista se llama "Día", no "Hoy" como en los documentos anteriores, porque puede mostrar otro día. "Hoy" es el botón para volver. *(decisión mía)*
- **Sí:** solo se listan los días con cumpleaños. **No:** los días vacíos, que alargan el mes. *(decisión mía)*
- **Sí:** el periodo completo sin páginas. Un corte de página podría ocultar un cumpleaños. *(decisión mía)*
- **Sí:** los cumpleaños se calculan en TypeScript a partir de los clientes del mes. **No:** una función de Postgres, que repetiría en SQL la regla del 29 de febrero. *(decisión mía)*
- **Sí:** un error cuando la consulta se corta en 1000 filas. **No:** mostrar una lista incompleta. *(decisión mía)*
- **Sí:** el enlace envía el año, no la fecha completa. El resto sale de la fecha de nacimiento, así que nunca se contradicen. *(decisión mía)*
- **Sí:** años de 2000 a 2100 en la URL. Evita fechas raras y no tiene efecto práctico. *(decisión mía)*

## Riesgos

| Riesgo | Mitigación |
|---|---|
| La zona horaria del servidor recorre un día "hoy" o la semana | Las fechas son texto, "hoy" sale de `todayInMexico` y las cuentas son en UTC, con pruebas |
| Más de 1000 clientes activos comparten los meses de nacimiento de un periodo | La consulta lanza un error en lugar de ocultar clientes; si llega a pasar, se carga por partes |
| La lista no muestra ningún aviso, pero la página da un error (nombre largo, falta el fondo) | Aceptado: la etiqueta cubre solo la plantilla y sus textos, y la página explica lo demás |
| La felicitación de un cliente del 29 de febrero dice "29 de febrero" pero aparece en el día 28 | Es la regla de BR-05, decidida en la spec 07 |
| Alguien abre en diciembre una felicitación de enero desde Clientes y sale el año en curso | Cumpleaños es la pantalla de inicio y el camino recomendado; `09-manual-send` envía desde ahí |

## Qué **no** está en esta spec

- Enviar felicitaciones, historial de envíos, ajuste del destinatario o aviso de "ya enviado".
- Días hábiles, fines de semana o feriados.
- Búsqueda por nombre o filtro por empresa cliente.
- Miniaturas, diálogo de felicitación o cuadrícula de calendario.
- Edad o año de nacimiento.
- Exportar o descargar varias felicitaciones.

Cada una de esas cosas, si llega, va en su propia spec.
