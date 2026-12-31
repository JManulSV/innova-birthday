[English](../architecture.md) · **Español**

# InnovaBirthday: Arquitectura (v0.16)

> Traducción de `architecture.md` v0.16. Si difieren, manda la versión en inglés.

Deriva de [product-spec.md](product-spec.md) v0.14. Si algo aquí contradice la spec del producto, manda la spec del producto. Antes de la v0.5 era el plan técnico (`plan-tecnico.md` v0.4); el modelo de datos ahora está en [database.md](database.md) y las reglas del dominio en [business-rules.md](business-rules.md).

**Cambios v0.16:** la [spec 12](../../specs/es/12-holidays.md) agrega la pantalla Feriados a la §3 (sus páginas, acciones, esquema, formulario, tabla y tarjetas, menú de fila, botón de carga y enlaces de año), el aviso compartido por Cumpleaños y Feriados, el acceso a datos de feriados y las funciones puras de días hábiles, cobertura, feriados oficiales y el plan de rangos. La §7 registra las decisiones de feriados de la Etapa 6 tal como se construyeron, y la §8 actualiza el riesgo de feriados.

**Cambios v0.15:** [spec 11](../../specs/es/11-send-history.md) agrega la pantalla Historial a la §3 (su página, estado de carga, filtros, tabla y tarjetas del teléfono), la consulta del historial, las funciones puras de la causa de un fallo y de las etiquetas de cada fila, `escapeLike` en su propio archivo y el estado opcional de los controles de listado compartidos. La §7 recoge las decisiones de la Etapa 4 tal como se construyeron.

**Cambios v0.14:** la [spec 10](../../specs/es/10-summaries.md) construye la tarea programada diaria con Vercel Schedules, que reemplaza a Vercel Cron (§1, §2, §4, §5, §8), a las 11:00, hora de México, en lugar de las 8:00. §3 agrega su ruta, los resúmenes y sus correos. §4 agrega el uso más amplio de la clave de servicio y la excepción de `/api/cron/` en el proxy.

**Cambios v0.13:** la [spec 09](../../specs/es/09-manual-send.md) agrega el envío desde la página de la felicitación a §3 (la página de Ajustes, el acceso a datos del historial de envíos y de ajustes, el armado del correo y el envoltorio de Resend), el cliente con clave de servicio solo para el historial de envíos, las tres variables de entorno nuevas, y la restricción de Resend verificada en §6. §7 da las decisiones de la Etapa 3 tal como se construyeron.

**Cambios v0.12:** la [spec 08](../../specs/es/08-birthdays-screen.md) agrega la pantalla Cumpleaños a §3 (su página, sus tres componentes, sus funciones de periodo y de cumpleaños, y sus dos consultas de datos). §7 dice que la Etapa 3 se divide: la spec 08 es la pantalla y la spec 09 el envío.

**Cambios v0.11:** la [spec 07](../../specs/es/07-greeting-images.md) decide las imágenes: `next/og` dibuja los textos y `sharp` escribe el JPG final (§1, §2, §7). §3 agrega los archivos de la felicitación, la página Textos y la página de felicitación. §4 agrega la regla de que los nombres de los clientes nunca se envían a un servicio de fuentes.

**Cambios v0.10:** §3 agrega los archivos de plantillas de la [spec 06](../../specs/es/06-templates.md): las rutas `(app)/templates/` (listado, nuevo, editar, formulario, menú de fila, acciones y esquema), la ruta de fondos `templates/backgrounds/[path]`, `lib/db/templates.ts`, `lib/db/template-backgrounds.ts`, las funciones puras de fondos y audiencias en `lib/domain/`, las dos migraciones, y la excepción del proxy que permite que la ruta de fondos responda 401. §4 agrega las reglas para los archivos en Storage.

**Cambios v0.9:** §3 agrega los archivos de clientes de la [spec 04](../../specs/es/04-clients.md): las rutas `(app)/clients/` (lista, nuevo, editar, formulario, menú de fila, acciones y esquema), `lib/db/clients.ts`, las funciones de fecha puras en `lib/domain/` y el mensaje de rechazo de BR-12 (`company-deactivation.ts`), y la migración de clientes.

**Cambios v0.8:** §3 agrega los archivos de empresas cliente de la [spec 03](../../specs/es/03-client-companies.md): las rutas `(app)/client-companies/`, los controles de listado compartidos por todos los listados (movidos a `components/`), `lib/db/client-companies.ts`, el componente `textarea` y la segunda migración.

**Cambios v0.7:** §3 agrega los archivos de empresas internas de la [spec 02](../../specs/es/02-internal-companies.md): las rutas `(app)/internal-companies/`, `lib/list-params.ts`, `lib/db/internal-companies.ts`, el `lib/db/database.types.ts` generado y la primera migración.

**Cambios v0.6:** §3 confirmada por la [spec 01](../../specs/es/01-base-and-auth.md): archivos reales de la Etapa 0, el nombre del archivo interceptor (`proxy.ts`), el nombre del archivo de configuración de Supabase (`config.jsonc`) y qué carpetas llegan con etapas posteriores.

**Cambios v0.5:** se separa en arquitectura y base de datos; se agregan el diagrama del sistema y la estructura de carpetas; nuevo riesgo sobre la hora del cron en el plan Hobby de Vercel.

## 1. Stack y servicios
| Capa | Elección | Nota |
|---|---|---|
| Frontend y API | Next.js (App Router, TypeScript) en Vercel | Server Actions y Route Handlers |
| Base de datos y auth | Supabase (PostgreSQL + Auth + Storage) | RLS en todas las tablas |
| Imágenes | `next/og` (Satori + Resvg) para los textos; `sharp` para el JPG final | Decidida en la [spec 07](../../specs/es/07-greeting-images.md) |
| Correo | Resend (plan gratuito) | Ver restricción en §6 |
| Tareas programadas | Vercel Schedules (beta) | Una sola programación diaria que despacha las tareas. Vercel llama a Cron Jobs una función heredada ([spec 10](../../specs/es/10-summaries.md)) |
| Importación | `xlsx` (SheetJS) | Se confirma en la Etapa 5 |
| UI | Tailwind CSS + shadcn/ui | Pantallas sencillas ([ui-ux.md](ui-ux.md)) |
| Validación | Zod | Formularios, importación, variables de entorno |
| Pruebas | Vitest | Lógica de negocio pura |

## 2. Vista general del sistema
```mermaid
flowchart LR
  U[Usuario interno] -->|navegador| N[Next.js en Vercel]
  C[Vercel Schedules 11:00 México] -->|CRON_SECRET| D["/api/cron/daily"]
  D --> N
  N -->|clave anon + sesión| S[(Supabase: Postgres, Auth, Storage)]
  N -->|clave de servicio, solo servidor| S
  N -->|textos con next/og, JPG con sharp| I[Generación de imágenes]
  N -->|SDK| R[Resend]
  R -->|correo| E[Destinatario]
  E -->|reenvía| K[Cliente]
```

## 3. Estructura de carpetas propuesta
Confirmada por la [spec 01](../../specs/es/01-base-and-auth.md) (Etapa 0) la [spec 02](../../specs/es/02-internal-companies.md) (empresas internas), la [spec 03](../../specs/es/03-client-companies.md) (empresas cliente) y la [spec 04](../../specs/es/04-clients.md) (clientes) y la [spec 06](../../specs/es/06-templates.md) (plantillas). Las carpetas marcadas *(Etapa N)* todavía no existen; las crea la primera spec que las necesite.
```
vercel.json               la programación diaria (spec 10)
.github/workflows/ci.yml  CI: revisión de formato, lint, typecheck, pruebas, build
src/
  proxy.ts                interceptor de peticiones ("middleware"; Next.js 16 lo llama proxy):
                          refresca la sesión, redirige a /login si no hay; deja pasar /api/cron/ (spec 10)
  app/                    rutas (App Router)
    (auth)/login/         página de login, formulario, acción signIn, esquema del login
    (app)/                layout protegido (menú lateral, cerrar sesión) y páginas
                              page.tsx redirige a /birthdays (spec 08)
    (app)/birthdays/          página Cumpleaños, estado de carga y _components/: period-nav, birthday-filter, birthday-list (spec 08), con las etiquetas de envío (spec 09)
    (app)/internal-companies/  listado, páginas de nueva y editar, Server Actions, formulario y menú de fila (spec 02)
    (app)/client-companies/    listado, páginas de nueva y editar, Server Actions, formulario y menú de fila (spec 03)
    (app)/clients/            listado, páginas de nueva y editar, Server Actions, esquema, formulario y menú de fila (spec 04)
                              [id]/greeting/ es la página de felicitación, con su sección Envío y la acción sendGreeting (spec 09); [id]/greeting/image/ sirve el JPG (spec 07)
    (app)/templates/          listado, páginas de nueva y editar, Server Actions, esquema, formulario, menú de fila y
                              diálogo de reemplazo (spec 06); backgrounds/[path]/ sirve los archivos privados
                              [id]/texts/ es la página Textos con su vista previa; [id]/preview/ sirve la vista previa (spec 07)
    (app)/history/           página Historial, estado de carga y _components/: history-filters, history-table (la tabla y las tarjetas del teléfono) (spec 11)
    (app)/holidays/         página Feriados, estado de carga, Server Actions, esquema y _components/: holiday-form, holiday-table (la tabla y las tarjetas del teléfono), holiday-row-actions, load-official-button, year-nav; páginas new/ y [date]/edit/ (spec 12)
    (app)/_components/      componentes compartidos de las páginas protegidas: missing-holidays-notice, que aparece en Cumpleaños y Feriados (spec 12)
    (app)/settings/          página de Ajustes, Server Action, formulario y esquema: el correo destinatario (spec 09)
    api/cron/daily/       tarea programada diaria, autorizada con CRON_SECRET (spec 10)
    error.tsx, not-found.tsx
  components/
    ui/                   componentes de shadcn/ui (de terceros, solo se editan estilos)
    search-box.tsx, status-filter.tsx, pagination-links.tsx
                          controles de listado compartidos por todos los listados, con prop basePath (spec 03)
  lib/
    auth.ts               verificaciones de sesión getUser() / requireUser()
    action-result.ts      tipo ActionResult para las Server Actions
    list-params.ts        parámetros de la URL del listado (?q, ?status, ?page), cálculo de páginas y parseCompanyParam, con pruebas (specs 02 y 08); parseSendResult y parseEmailType de Historial (spec 11)
    birthday-params.ts    parámetros de la URL de Cumpleaños y sus enlaces, con pruebas (spec 08)
    env.ts                variables de entorno validadas con Zod (único que lee process.env)
    utils.ts              helper cn() de nombres de clase para shadcn/ui
    db/
      supabase-server.ts      cliente del servidor (cookies, clave anon, server-only)
      supabase-middleware.ts  refresco de sesión que usa proxy.ts
                          supabase-admin.ts       cliente con clave de servicio, solo servidor, usado para escribir email_log (spec 09) y por la tarea programada (spec 10)
      internal-companies.ts  acceso a datos de empresas internas, solo servidor (spec 02)
      client-companies.ts    acceso a datos de empresas cliente, solo servidor (spec 03)
      clients.ts             acceso a datos de clientes, solo servidor (spec 04); listBirthdayClients (spec 08)
      templates.ts           acceso a datos de plantillas, solo servidor (spec 06); listAllActiveTemplates (spec 08)
      template-backgrounds.ts  subida, descarga y borrado de archivos de fondo, solo servidor (spec 06)
      settings.ts            la única fila de ajustes: correo destinatario, solo servidor (spec 09)
      escape-like.ts          escapeLike, para la búsqueda de todos los listados (spec 11)
      email-log.ts           historial de envíos (lee con la sesión, inserta con la clave de servicio), solo servidor (spec 09); hasSentSummary (spec 10); listEmailHistory (spec 11)
      holidays.ts            acceso a datos de feriados, solo servidor (spec 12)
      database.types.ts      generado por npm run db:types; no editar
    greetings.ts          felicitación de un cliente: elección de plantilla, textos e imagen, solo servidor (spec 07); el año es un parámetro (spec 08)
    summaries.ts          envía los resúmenes que tocan en una fecha y los registra, solo servidor (spec 10)
    domain/               lógica de negocio pura, sin I/O, con pruebas Vitest (spec 04: fechas de nacimiento, hora de México, mensaje de BR-12)
                          (fechas, días hábiles, cobertura, selección de plantilla)
                          (spec 06: revisión de archivos de fondo, etiquetas de audiencia)
                          (spec 07: ajustes de texto, texto de cumpleaños y regla de ajuste, petición de vista previa, borrador del formulario)
                          (spec 08: periodos de cumpleaños, cumpleaños en un periodo, etiquetas; templateWarning en template-selection)
                          (spec 09: resumen de envíos de la felicitación, birthdayToGreet, formato de fecha y hora de México)
                          (spec 10: días de cada resumen, semanas de un mes, lista de cumpleaños compartida, desglose mensual)
                          (spec 11: causa de un envío fallido, filas del historial y su título)
                          (spec 12: días hábiles y cobertura, feriados oficiales y año faltante, plan de rangos de feriados)
    email/                greeting-email.ts (asunto, texto y HTML de E1) y resend.ts, el envoltorio de Resend, solo servidor (spec 09); summary-email.ts (E3 y E4), html.ts y message-hash.ts, compartidos por todos los correos (spec 10)
    images/               imágenes de felicitación (spec 07): fonts.ts (lee y mide las fuentes), greeting-image.tsx (diseño, textos con next/og, JPG con sharp), fonts/ (cuatro archivos .ttf y sus licencias)
supabase/
  config.jsonc            configuración local de Supabase (formato de la CLI; registro desactivado)
  migrations/             SQL versionado (internal_companies de la spec 02, client_companies de la spec 03, clients de la spec 04, plantillas y eliminación de empresas con plantillas de la spec 06, configuración de plantillas de la spec 07)
                          email_log y settings de la spec 09 (20261224120000_email_log_settings.sql); period_start de la spec 10 (20261229120000_email_log_summaries.sql)
                          holidays de la spec 12 (20261230120000_holidays.sql)
  seed.sql                solo datos falsos (usuario de prueba local, 30 empresas internas, 30 empresas cliente y 40 clientes)
```

## 4. Reglas transversales
- **Zona horaria:** America/Mexico_City (UTC-6 fijo, sin horario de verano). La programación de `vercel.json` tiene su propia zona horaria, así que su hora es la de México. Las fechas de negocio son cadenas `YYYY-MM-DD` en hora de México para evitar errores de desfase.
- **Hora de envío:** fija en 11:00, definida en `vercel.json`; no se configura desde la pantalla de ajustes en el MVP.
- **Lógica del dominio:** días hábiles, cobertura, 29 de febrero y selección de plantilla siguen [business-rules.md](business-rules.md) y viven en `src/lib/domain/` con pruebas unitarias.
- **Seguridad:** variables de entorno validadas al arranque; clave de servicio solo en archivos de servidor (spec 09: el historial de envíos lo escribe solo el servidor, con supabase-admin.ts; spec 10: la tarea programada no tiene sesión de usuario, así que también lee con esta clave, pasando el cliente a las mismas consultas que usan las pantallas); sin registro público en Supabase Auth; middleware que protege todas las rutas salvo `/login` y `/templates/backgrounds/`, que responde 401 por sí misma (spec 06), y `/api/cron/`, que no tiene sesión y revisa `CRON_SECRET` (spec 10); RLS en todas las tablas ([database.md](database.md#seguridad-a-nivel-de-fila-rls)).
- **Archivos en Storage (spec 06):** el bucket privado `template-backgrounds` guarda los fondos. El nombre del objeto es un UUID nuevo sin extensión, que se guarda en `background_path`, con el tipo de contenido guardado en el objeto. Un objeto nunca se sobrescribe: un fondo nuevo es un objeto nuevo y su URL puede cachearse. La subida va primero y después se escribe la fila; si la fila falla, el objeto nuevo se elimina. Los borrados van después de la fila: cuando cambia un fondo, se elimina una plantilla o se elimina una empresa, primero se escribe la fila y el objeto anterior se elimina al final. Si un borrado falla, el error se registra y el usuario sigue viendo éxito, porque el archivo sobrante no es accesible desde la aplicación. La única forma de leer un fondo es `GET /templates/backgrounds/[path]`, que revisa la sesión.
- **Nombres de clientes y servicios de fuentes (spec 07):** las fuentes son los cuatro archivos .ttf del repositorio, que se leen del disco. El nombre de un cliente nunca se envía a un servicio de fuentes: `layoutGreeting` revisa cada carácter antes de dibujar, así que `next/og` nunca pide un glifo que falte.
- **Pruebas:** unitarias con Vitest en fechas, días hábiles, cobertura, selección de plantilla y, en su etapa, validación de la importación.

## 5. Automatización: una programación diaria que despacha
Una sola programación de Vercel, `0 11 * * *` en America/Mexico_City, llama a `GET /api/cron/daily` (protegida con `CRON_SECRET`). La ruta decide qué ejecutar según la fecha de hoy en México:

| Condición | Tarea |
|---|---|
| Hoy es día 1, 2 o 3, y todavía no se envió | Resumen mensual ([BR-09](business-rules.md#br-09-resumen-mensual)) |
| Hoy es lunes, martes o miércoles, y todavía no se envió | Resumen semanal ([BR-10](business-rules.md#br-10-resumen-semanal)) |
| Hoy es día hábil | Felicitación diaria ([BR-03](business-rules.md#br-03-cobertura-diaria)), en la Etapa 6 |

Si coinciden varias condiciones (por ejemplo, lunes 1), se envían todos los correos correspondientes. Vercel no reintenta una ejecución fallida, así que los días adicionales son los reintentos de los resúmenes. La ruta responde 500 cuando un resumen necesita atención, y Vercel muestra esa ejecución como error. La tarea corre solo en producción; con `npm run dev`, `?date=` prueba cualquier día.

### Flujo de la felicitación diaria
```
hoy = fecha en México
si no isBusinessDay(hoy): terminar
cubiertas = coveredDates(hoy)                      -- BR-03
cumpleaños = clientes activos cuyo cumpleaños cae en una fecha cubierta (BR-05, BR-11)
pendientes = cumpleaños sin envío exitoso para (client_id, target_date)   -- BR-04, BR-07
generar cada imagen, enviar UN correo con todas, registrar una fila por cliente  -- BR-08
```
- Idempotencia: el índice único en `(client_id, target_date)` y la consulta previa evitan duplicados si Vercel reintenta o si ya hubo un envío manual.
- Si falla un día completo, no hay recuperación automática en el MVP: queda en el historial y se envía manualmente (por confirmar en la Etapa 6).

## 6. Restricción conocida: Resend sin dominio propio
Con el remitente de pruebas de Resend (`onboarding@resend.dev`) solo se puede enviar al correo con el que se registró la cuenta. La spec 09 lo usa para el MVP: la cuenta se crea con la dirección del destinatario, y el destinatario por defecto es `sol.qfg@innovacorp.mx`. Resend rechaza otras direcciones y el intento queda como `failed`, así que la página de la felicitación muestra el fallo. Verificado en la spec 09 con la dirección de la propia cuenta (aceptado y entregado). Enviar a cualquier otra dirección necesita un dominio verificado, que queda fuera del MVP. Revisar los límites del plan gratuito en la documentación vigente de Resend.

## 7. Decisiones preliminares por etapa (se confirman en cada spec)
- **Etapa 2 (decidida en la spec 07):** `next/og` dibuja los textos sobre una imagen transparente de 1700 × 1100; `sharp` los pone sobre el fondo y escribe el JPG final (calidad 90, 4:4:4), así que los fondos CMYK pasan a colores normales. Las fuentes son cuatro archivos .ttf estáticos; `opentype.js` las mide, porque `next/og` no soporta fuentes variables. La felicitación se genera bajo demanda y nunca se guarda.
- **Etapa 3 (decidida y construida en la spec 09):** la spec 08 es la pantalla, sin correo. La spec 09 envía desde la página de la felicitación con el SDK de Resend (fijado en 6.51.2), imagen adjunta como Buffer. La sección Envío lee el último envío del cumpleaños desde `email_log` (`summarizeSends`), y un reenvío necesita la confirmación del usuario. La clave de idempotencia es la de Resend, armada con el cliente, la fecha objetivo, el número de envíos exitosos y un hash del mensaje ([emails.md](emails.md#e1-felicitación-manual)). El destinatario es la única fila de `settings`.
- **Etapa 4 (resúmenes decididos y construidos en la spec 10):** los correos de resumen son una tabla HTML sencilla con versión de texto y un enlace a Cumpleaños ([emails.md](emails.md#e3-resumen-semanal)). El semanal usa la misma lista que la pantalla. El historial de envíos (spec 11) es una pantalla de solo lectura sobre `email_log`, sin cambios en el esquema. La causa de cada fallo es un texto en español elegido por el nombre y el mensaje del error; el error original nunca llega a la página.
- **Etapa 5:** mapeo de columnas, validación fila por fila con Zod, vista previa antes de confirmar.
- **Etapa 6:** un correo por ejecución con todas las imágenes adjuntas; verificar el límite de tamaño total de adjuntos de Resend y decidir qué hacer un día con muchos cumpleaños. Pantalla de feriados con alta y baja. Construida en la spec 12: los feriados oficiales son los días de descanso obligatorio de la ley, cargados una vez por año con un botón, y un aviso aparece cuando falta un año.
- El plan Hobby de Vercel limita la frecuencia de las tareas programadas, y sus términos son de uso no comercial: revisar si la empresa necesita el plan Pro.

## 8. Riesgos
| Riesgo | Mitigación |
|---|---|
| Resend sin dominio solo envía al dueño de la cuenta | Crear la cuenta con el correo del destinatario; dominio propio después |
| Satori no reproduce exactamente un diseño de Canva | Plantillas como fondo PNG más texto; validar una real al empezar la Etapa 2 |
| La tarea programada de Vercel se retrasa o falla un día | Idempotencia, dos intentos más para los resúmenes, historial visible y envío manual como respaldo |
| Vercel cambia Schedules mientras está en beta | La ruta es un `GET` simple con un secreto; volver a Cron Jobs cambia solo `vercel.json` (`0 17 * * *` en UTC) |
| En el plan Hobby la ejecución empieza dentro de los 15 minutos siguientes a su hora (11:00–11:15 México) | Aceptable; avisar al destinatario; plan Pro si la hora exacta importa |
| Un día con muchas felicitaciones supera el tamaño de adjuntos | Verificar el límite; dividir en más de un correo si hace falta |
| Feriados mal cargados provocan envíos tarde o de más | Calendario editable; feriados oficiales cargados cada año con un botón, y un aviso cuando falta un año ([spec 12](../../specs/es/12-holidays.md)); la ley se revisa cada año |
| Datos personales de clientes | RLS, claves solo en servidor, sin registro público |
