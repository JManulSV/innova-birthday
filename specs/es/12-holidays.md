[English](../12-holidays.md) · **Español**

# SPEC 12 — Calendario de feriados

> Traducción de `specs/12-holidays.md`. Si difieren, manda la versión en inglés.

> **Status:** Implementado
> **Depende de:** SPEC 08
> **Fecha:** 2026-12-30
> **Objetivo:** Permitir que los usuarios con sesión mantengan un calendario anual de feriados oficiales y de la empresa, que decide los días hábiles del saludo automático.

## Por qué existe esta spec

Abre la Etapa 6 ([roadmap](../../docs/es/roadmap.md)). El saludo diario (`13-daily-greeting`) se envía solo en días hábiles, así que necesita primero el calendario y las reglas de fecha. Esta spec no envía ningún correo.

La pregunta abierta de la Etapa 6, qué hacer cuando falla un día completo, pertenece a `13-daily-greeting` y no bloquea esta spec.

**Días oficiales**, revisados el 2026-12-30:

- El artículo 74 de la Ley Federal del Trabajo fija los días de descanso obligatorio ([texto](https://mexico.justia.com/federales/leyes/ley-federal-del-trabajo/titulo-tercero/capitulo-iii/)).
- El 1 de octubre, cada seis años, sustituyó al 1 de diciembre en la reforma publicada el 2024-09-30 ([decreto](https://gaceta.diputados.gob.mx/PDF/66/2024/sep/DOF30sep2024-Art74LeyFedTrabajo.pdf)). El siguiente es en 2030.
- Los días de elección también son de descanso. El de 2027 es el 6 de junio, domingo ([fuente](https://www.bloomberglinea.com/latinoamerica/mexico/calendario-2027-en-mexico-dias-de-descanso-obligatorio-puentes-oficiales-y-dias-sin-clases-de-la-sep/)), así que ya es un día no hábil.

## Alcance

**Dentro:**

- La tabla `holidays`, con los feriados oficiales de 2027 ya cargados.
- Una pantalla **Feriados** en `/holidays`, un año a la vez: agregar, editar y eliminar feriados de ambos tipos.
- Una fecha final opcional al agregar, que crea un feriado por cada día.
- Un botón "Cargar feriados oficiales", para un año que no tiene feriados oficiales.
- Un aviso en Cumpleaños y en Feriados cuando faltan los feriados oficiales de un año.
- El nombre del feriado junto a la fecha en la lista de Cumpleaños.
- Las funciones puras de [BR-01](../../docs/es/business-rules.md#br-01-día-hábil) y [BR-03](../../docs/es/business-rules.md#br-03-cobertura-diaria), con pruebas.
- Actualizaciones a los documentos globales que esta spec cambia, con sus copias en `docs/es/`.

**Fuera de alcance (para specs futuras):**

- El saludo diario, su correo y su política de recuperación (`13-daily-greeting`).
- Leer el calendario desde la tarea programada. `13-daily-greeting` le da el privilegio a `service_role`.
- Cargar los feriados oficiales sin una persona.
- Los días de elección, que caen en domingo.
- Semana Santa, el 2 de noviembre y el 12 de diciembre. Un usuario puede agregarlos como feriados de la empresa.
- Feriados que se repiten cada año por sí solos.
- Feriados de una sola empresa interna, y medios días.
- Feriados en los correos de resumen.

## Modelo de datos

### Migración `supabase/migrations/<timestamp>_holidays.sql`

La marca de tiempo debe ser posterior a `20261229120000_email_log_summaries.sql`.

```sql
create type holiday_kind as enum ('official', 'company');

create table holidays (
  date date primary key check (date between date '2000-01-01' and date '2100-12-31'),
  name text not null check (char_length(name) between 1 and 100),
  kind holiday_kind not null default 'company',
  created_at timestamptz not null default now()
);
```

La misma migración también:

- Activa RLS, con políticas de `select`, `insert`, `update` y `delete` para `authenticated`.
- Otorga esos cuatro privilegios a `authenticated`, y revoca todo a `anon`.
- Inserta los siete feriados oficiales de 2027.

La clave primaria es la fecha, así que hay como máximo un feriado por fecha ([BR-02](../../docs/es/business-rules.md#br-02-feriados)).

### Feriados oficiales

| Día | Nombre | 2027 |
|---|---|---|
| 1 de enero | "Año Nuevo" | 2027-01-01 |
| Primer lunes de febrero | "Día de la Constitución" | 2027-02-01 |
| Tercer lunes de marzo | "Natalicio de Benito Juárez" | 2027-03-15 |
| 1 de mayo | "Día del Trabajo" | 2027-05-01 |
| 16 de septiembre | "Día de la Independencia" | 2027-09-16 |
| 1 de octubre, cada seis años desde 2024 | "Transmisión del Poder Ejecutivo Federal" | — |
| Tercer lunes de noviembre | "Día de la Revolución" | 2027-11-15 |
| 25 de diciembre | "Navidad" | 2027-12-25 |

### Semilla

`supabase/seed.sql` recibe dos feriados de la empresa: 2027-03-26 "Viernes Santo" y 2027-11-02 "Día de Muertos".

### Funciones de dominio

Puras, en `src/lib/domain/`, con pruebas:

```ts
// business-days.ts
isWeekend(date: string): boolean
isBusinessDay(date: string, holidays: ReadonlySet<string>): boolean      // BR-01
getCoveredDates(today: string, holidays: ReadonlySet<string>): string[]  // BR-03

// official-holidays.ts
officialHolidays(year: number): { date: string; name: string }[]         // en orden de fecha
missingOfficialYear(today: string, loadedYears: ReadonlySet<number>): number | null

// holiday-range.ts
planHolidayDates(input: { from: string; to: string | null; existing: ReadonlySet<string> }):
  { dates: string[]; skipped: number }
```

`getCoveredDates` solo conoce los feriados que recibe. Quien lo llama debe cargar también los posteriores a `today`.

`missingOfficialYear` revisa primero el año actual. Desde el 1 de diciembre revisa también el año siguiente:

| Hoy | Años con feriados oficiales | Resultado |
|---|---|---|
| 2027-11-30 | 2027 | `null` |
| 2027-12-01 | 2027 | 2028 |
| 2027-12-01 | 2027, 2028 | `null` |
| 2028-01-10 | 2027 | 2028 |
| 2028-12-15 | 2027 | 2028 |

`planHolidayDates` con fecha final omite fines de semana y las fechas que ya son feriado. Sin fecha final, o con la misma fecha dos veces, es un solo día: un fin de semana se acepta, y solo se omite un feriado existente.

| Desde | Hasta | Existentes | Fechas | Omitidas |
|---|---|---|---|---|
| 2027-12-21 | 2028-01-01 | 2027-12-25 | 9 | 3 |
| 2027-09-13 | 2027-09-17 | 2027-09-16 | 4 | 1 |
| 2027-12-11 (sábado) | — | ninguno | 1 | 0 |
| 2027-12-25 | — | 2027-12-25 | 0 | 1 |

### Acceso a datos

`src/lib/db/holidays.ts`, solo del lado del servidor, con la sesión del usuario:

```ts
type HolidayKind = "official" | "company";
type Holiday = { date: string; name: string; kind: HolidayKind };

listHolidays(period: { from: string; to: string }): Promise<Holiday[]>   // por fecha
getHoliday(date: string): Promise<Holiday | null>
listOfficialYears(years: number[]): Promise<Set<number>>                 // los que tienen al menos uno
insertHolidays(rows: Holiday[]): Promise<number>                         // ignora fechas repetidas
updateHoliday(date: string, input: Holiday):
  Promise<{ ok: true } | { ok: false; reason: "duplicate" | "not_found" }>
removeHoliday(date: string): Promise<boolean>
```

`insertHolidays` guarda todas sus filas en una sola instrucción y devuelve cuántas insertó.

## Comportamiento

### Pantalla

- `/holidays` muestra todos los feriados de un año, por fecha, sin paginación ni búsqueda.
- `?year=` elige el año. Se lee con `parseBirthdayYear`: de 2000 a 2100, y cualquier otro valor es el año actual en México.
- Hay enlaces al año anterior y al siguiente sobre la lista. No pasan de 2000 ni de 2100.
- En escritorio, una tabla con las columnas Fecha, Nombre y Tipo, más el menú de fila. En el teléfono, una tarjeta por fila.
- El menú de fila tiene "Editar" y "Eliminar". Ambos tipos tienen las mismas acciones.
- `loading.tsx` muestra esqueletos.

### Agregar y editar

- `/holidays/new` tiene Fecha, Fecha final (opcional), Nombre y Tipo. Tipo empieza en "De la empresa".
- `/holidays/[date]/edit` tiene Fecha, Nombre y Tipo. Una fecha que no es real o que no tiene feriado muestra la página de no encontrado.
- Al guardar, la app va al año de la primera fecha.
- Un rango tiene como máximo 31 días, contando ambos extremos.
- Cuando se omiten todos los días de un rango, no se guarda nada y el formulario muestra un error.
- Un feriado oficial solo se puede guardar en un año que ya tiene feriados oficiales. Si no, un día agregado a mano ocultaría el botón y el aviso mientras faltan los demás. Un rango se rechaza si alguno de sus años no tiene ninguno.
- Se aceptan fechas pasadas.

### Cargar los feriados oficiales

- El botón aparece cuando el año en pantalla no tiene feriados oficiales y es el año actual o uno posterior.
- Agrega las fechas de `officialHolidays(year)` sin diálogo, porque la lista muestra el resultado y cada fila se puede eliminar.
- Una fecha que ya tiene un feriado de la empresa conserva ese feriado.
- La acción vuelve a revisar las mismas dos condiciones en el servidor.

### Aviso

- `src/app/(app)/_components/missing-holidays-notice.tsx`, un componente de servidor, se muestra en Cumpleaños y en Feriados.
- Aparece cuando `missingOfficialYear` devuelve un año, con un enlace a ese año en Feriados.

### Cumpleaños

- Un bloque de día cuya fecha es feriado, de cualquier tipo, muestra "Feriado: <nombre>" junto a su encabezado. El texto se ajusta en el teléfono.
- Los feriados sin cumpleaños no aparecen, y `buildBirthdayDays` no cambia, así que el resumen semanal sigue igual.

### Acciones del servidor

`src/app/(app)/holidays/actions.ts` tiene `createHolidays`, `updateHoliday`, `deleteHoliday` y `loadOfficialHolidays`. Cada una revisa la sesión, valida con Zod y actualiza `/holidays` y `/birthdays`.

### Texto de la interfaz

| Dónde | Texto |
|---|---|
| Menú y título de la página | "Feriados", entre Plantillas e Historial |
| Pestaña del navegador | "Feriados · InnovaBirthday" |
| Enlaces de año | "Anterior" · "Siguiente", con el año entre ellos |
| Fecha en la lista | "Lunes 15 de marzo" (`dayHeading`) |
| Tipos | "Oficial" · "De la empresa" |
| Botones | "Agregar" · "Cargar feriados oficiales" |
| Títulos de formulario | "Nuevo feriado" · "Editar feriado" |
| Ayuda de Fecha final | "Opcional. Agrega cada día del rango, sin sábados, domingos ni días que ya son feriado." |
| Guardado, un día | "Feriado guardado." |
| Guardado, rango | "Feriados agregados: 9. Días omitidos: 3." |
| Oficiales cargados | "Feriados oficiales agregados: 7." |
| Eliminado | "Feriado eliminado." |
| Diálogo de eliminar | "¿Eliminar «Navidad»?" · "Sábado 25 de diciembre de 2027 dejará de ser feriado. Esta acción no se puede deshacer." |
| Año vacío | "No hay feriados en 2028." |
| Aviso | "Faltan los feriados oficiales de 2028." con el enlace "Ir a Feriados" |
| Cumpleaños | "Feriado: Navidad" |

| Error | Texto |
|---|---|
| Fecha vacía o no real | "Escribe una fecha válida." |
| Año fuera de 2000 a 2100 | "El año debe estar entre 2000 y 2100." |
| Fin antes del inicio | "La fecha final debe ser igual o posterior a la fecha." |
| Rango demasiado largo | "El rango no puede pasar de 31 días." |
| Nombre vacío o demasiado largo | "Escribe el nombre." · "El nombre no puede pasar de 100 caracteres." |
| Fecha ya usada | "Ya hay un feriado en esa fecha." |
| Todos los días del rango omitidos | "Todos los días del rango ya son feriado o fin de semana." |
| Oficial en un año sin feriados oficiales | "Primero carga los feriados oficiales de 2028." |
| Oficiales ya cargados | "Los feriados oficiales de 2028 ya están cargados." |
| Feriado no encontrado | "No se encontró el feriado." |

### Estructura resultante

```
supabase/
  migrations/<timestamp>_holidays.sql
  seed.sql                                  + 2 feriados de la empresa
src/
  app/(app)/
    layout.tsx                              + "Feriados"
    _components/missing-holidays-notice.tsx
    birthdays/page.tsx                      + aviso y feriados
    birthdays/_components/birthday-list.tsx + nombre del feriado
    holidays/
      page.tsx, loading.tsx, new/page.tsx, [date]/edit/page.tsx
      actions.ts, schema.ts, schema.test.ts
      _components/holiday-form.tsx, holiday-table.tsx,
        holiday-row-actions.tsx, load-official-button.tsx
  lib/
    birthday-params.ts                      exporta su primer y último año
    domain/
      business-days.ts, official-holidays.ts, holiday-range.ts   cada uno con su .test.ts
    db/
      holidays.ts
      database.types.ts                     regenerado
```

## Plan de implementación

1. **Migración, tipos y semilla.** Crear la migración, agregar las dos filas de la semilla y ejecutar `npm run db:types`. Comprobar: tras `npm run db:reset`, `holidays` tiene 9 filas, una fecha repetida se rechaza y `anon` no puede leer la tabla.
2. **Días hábiles.** Crear `business-days.ts` con pruebas. Las pruebas cubren cada fila de las tablas de BR-01 y BR-03. Comprobar: `npm test` pasa.
3. **Feriados oficiales y rangos.** Crear `official-holidays.ts` y `holiday-range.ts` con pruebas. Las pruebas cubren 2027, 2028 y 2030 (con el 1 de octubre), y las dos tablas de esta spec. Comprobar: `npm test` pasa.
4. **Lista.** Crear `holidays.ts`, la página con sus enlaces de año, tabla, tarjetas y estado de carga, y el enlace del menú. Comprobar: 2027 muestra 9 filas y 2028 muestra el mensaje de vacío.
5. **Agregar y editar.** Crear el esquema con pruebas, el formulario, sus dos páginas y las dos acciones. Comprobar: agregar un día, agregar un rango, editar una fecha, y ver cada error junto a su campo.
6. **Eliminar y cargar.** Crear el menú de fila con su diálogo, el botón y sus dos acciones. Comprobar: cargar 2028, ver 7 filas y ningún botón; eliminar una y ver que el botón no regresa.
7. **Aviso y Cumpleaños.** Crear el aviso, mostrarlo en ambas pantallas, y agregar el nombre del feriado a la lista. Comprobar: marzo de 2027 muestra "Feriado: Natalicio de Benito Juárez" el día 15. Eliminar los feriados oficiales del año actual y ver el aviso.
8. **Documentación.** Actualizar cada documento y su copia en `docs/es/`, subiendo la versión y agregando una línea de "Cambios":
    - `docs/product-spec.md`: la Etapa 6 registra lo que decide esta spec, y "pantalla de feriados" sale de su línea "Por detallar". La etapa sigue como Parcialmente definida.
    - `docs/business-rules.md`: BR-02, con la lista de días oficiales, la carga única por año, el aviso y la regla de rangos.
    - `docs/database.md`: `holidays` tal como se crea, con sus políticas y privilegios, y cómo se cargan los feriados oficiales.
    - `docs/ui-ux.md`: la fila de Feriados de §2; en §3, la lista por año, el aviso y el nombre del feriado en Cumpleaños.
    - `docs/architecture.md`: los archivos nuevos en §3, la línea de la Etapa 6 en §7 y el riesgo de feriados en §8.
    - `docs/roadmap.md`: el estado de esta spec.
    - `docs/glossary.md`: Cobertura usa `getCoveredDates`. Este archivo no tiene copia.

    `docs/emails.md` no cambia. Comprobar: las copias en español coinciden con las versiones en inglés.

## Criterios de aceptación

- [ ] `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` pasan localmente, y el workflow de CI pasa en el pull request.
- [x] `npm run db:reset` aplica la migración y la semilla sin errores, y las filas oficiales de 2027 coinciden con `officialHolidays(2027)`.
- [x] La base de datos rechaza un segundo feriado en la misma fecha, y `anon` no puede leer ni escribir la tabla.
- [x] Cada fila de las tablas de BR-01 y BR-03 pasa como prueba unitaria.
- [x] `officialHolidays` devuelve 7 días para 2027 y 2028, y 8 para 2030, con el 1 de octubre.
- [x] Cada fila de las tablas de `missingOfficialYear` y `planHolidayDates` pasa como prueba unitaria.
- [x] "Feriados" aparece en el menú entre "Plantillas" e "Historial". Sin sesión, `/holidays` redirige a `/login`.
- [x] La lista muestra solo los feriados del año elegido, por fecha, con su tipo. Un `year` inválido muestra el año actual.
- [x] Agregar un día sin fecha final crea un feriado, también en sábado o domingo.
- [x] Agregar 2027-12-21 a 2028-01-01 crea 9 feriados y el mensaje dice que se omitieron 3 días.
- [x] Un rango de 32 días, un fin antes del inicio y un rango con todos los días omitidos muestran su error y no guardan nada.
- [x] Agregar o mover un feriado a una fecha que ya tiene uno muestra "Ya hay un feriado en esa fecha." y no cambia nada.
- [x] Fecha, nombre y tipo se pueden editar en ambos tipos de feriado.
- [x] Eliminar pide confirmación con el nombre y la fecha. Cancelar no elimina nada.
- [ ] El botón aparece en el año actual y en los posteriores sin feriados oficiales, y en ningún otro año.
- [x] El botón agrega los feriados oficiales de ese año y luego desaparece. No regresa tras eliminar solo algunos de ellos.
- [x] Un feriado de la empresa en una fecha oficial sigue ahí, sin cambios, después de la carga.
- [x] Guardar un feriado oficial en un año sin feriados oficiales se rechaza con su mensaje.
- [x] El aviso aparece en Cumpleaños y en Feriados cuando el año actual no tiene feriados oficiales, y su enlace abre ese año. Desaparece tras la carga.
- [ ] Cumpleaños muestra "Feriado: <nombre>" en un día con cumpleaños que es feriado, en las tres vistas, y nada en otros días.
- [x] Los resúmenes semanal y mensual no cambian: sus pruebas pasan sin edición.
- [x] En una pantalla del ancho de un teléfono, Feriados muestra tarjetas, y ni Feriados ni Cumpleaños tienen desplazamiento horizontal.
- [x] Cada módulo creado o cambiado y cada símbolo exportado tiene su comentario TSDoc (se excluye `database.types.ts`).
- [x] Los documentos del paso 8 y sus copias en `docs/es/` están actualizados.

## Decisiones

Los puntos marcados *(decisión mía)* no se preguntaron durante la definición y conviene revisarlos al revisar esta spec.

- **Sí:** un botón que carga los feriados oficiales de un año. **No:** cargarlos desde la tarea programada, que tiene más partes y podría devolver un día eliminado. **No:** cargar varios años en una migración, que termina en un cambio de código.
- **Sí:** solo los días de descanso obligatorio de la ley. **No:** precargar Semana Santa, el 2 de noviembre y el 12 de diciembre, que habría que borrar cada año si la empresa trabaja.
- **Sí:** los feriados oficiales se pueden editar y eliminar, igual que los de la empresa. **No:** sólo lectura, porque la empresa puede trabajar en uno de esos días.
- **Sí:** una sola carga por año. **No:** un botón que agregue los días que faltan, porque volvería a ofrecer los eliminados a propósito.
- **Sí:** una fecha final opcional que crea una fila por día. **No:** guardar rangos, porque la regla de día hábil necesita fechas y cada día puede cambiar por separado.
- **Sí:** un rango omite fines de semana y feriados existentes, y dice cuántos. **No:** rechazar todo el rango.
- **Sí:** el aviso también aparece en Cumpleaños, la página de inicio, porque nadie abre Feriados todos los días.
- **Sí:** las funciones de BR-01 y BR-03 están en esta spec, así que la spec 13 solo tiene el envío.
- **Sí:** el nombre del feriado en Cumpleaños, para que el usuario sepa por qué un saludo sale antes.
- **No:** días de elección. Caen en domingo, así que no cambian ningún envío. *(decisión mía)*
- **Sí:** un feriado oficial necesita un año que ya esté cargado. *(decisión mía)*
- **Sí:** como máximo 31 días por rango, para que un año mal escrito no cree cientos de filas. *(decisión mía)*
- **Sí:** el botón aparece solo desde el año actual en adelante, porque los feriados pasados no cambian ningún envío. *(decisión mía)*
- **Sí:** un feriado de la empresa se queda al cargar los oficiales. Ambos tipos cuentan igual. *(decisión mía)*
- **Sí:** la carga no tiene diálogo. *(decisión mía)*
- **No:** búsqueda y paginación en Feriados. Un año tiene pocas filas. *(decisión mía)*

## Riesgos

| Riesgo | Mitigación |
|---|---|
| La ley cambia, y `officialHolidays` queda desactualizada | Las fechas se pueden editar, agregar y eliminar; la función es una tabla que cambiar |
| Nadie carga el año nuevo, y los saludos salen en un feriado en vez de antes | El aviso aparece desde el 1 de diciembre en la página de inicio, hasta que se carga el año |
| Se eliminan a propósito todos los feriados oficiales de un año, y el aviso regresa | Aceptado: es poco probable, y basta un día oficial para ocultarlo |
| Si esto se despliega antes de 2027, el aviso pide los feriados oficiales de 2026 | Aceptado: dura hasta el 31 de diciembre, y nada depende de ellos |
| Se agrega un feriado después de que ya se enviaron sus saludos, o se elimina después de enviarlos antes | Nada se envía dos veces: la spec 13 sigue [BR-07](../../docs/es/business-rules.md#br-07-sin-envíos-dobles) |

## Qué **no** está en esta spec

- El saludo diario, su correo o su recuperación.
- El privilegio de la tarea programada para leer el calendario.
- Una carga anual automática, o feriados que se repitan solos.
- Feriados por empresa interna, o medios días.
- Feriados en los correos de resumen.

Cada una de esas, si entra, va en su propia spec.
