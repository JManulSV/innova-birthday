[English](../07-greeting-images.md) · **Español**

# SPEC 07 — Imágenes de felicitación

> Traducción de `specs/07-greeting-images.md`. Si difieren, manda la versión en inglés.

> **Status:** Implementada
> **Depende de:** SPEC 04, SPEC 06
> **Fecha:** 2026-12-23
> **Objetivo:** Permitir a los usuarios con sesión definir cómo escribe cada plantilla el nombre y el cumpleaños del cliente, y ver y descargar la imagen de felicitación terminada de cualquier cliente activo.

## Por qué existe esta spec

Cierra la etapa 2 ([roadmap](../../docs/es/roadmap.md)). La spec 06 guarda los fondos; esta escribe sobre ellos. Las specs 08 (envío manual) y 11 (felicitación diaria) reutilizan la imagen que genera.

La spec de producto esperaba una sola fuente para todas las felicitaciones. Los tres diseños reales (Innova, Defentia y TPVs) usan fuentes, colores y posiciones distintas, así que cada plantilla guarda su propia configuración de textos.

Una prueba con `next/og` sobre los tres fondos reales, hecha al escribir esta spec, mostró que:

- Raleway y Montserrat se ven casi iguales a los diseños de Canva, con acentos incluidos.
- Ninguna fuente probada de Google Fonts es igual al nombre manuscrito de TPVs. Square Peg es la sustituta elegida.
- Un JPG a calidad 90 pesa de 0.23 a 0.40 MB. La misma imagen en PNG pesa de 1.4 a 2.0 MB.
- Cuando a una fuente le falta un carácter, `next/og` puede pedir ese texto a Google Fonts. Esto nunca debe pasar con el nombre de un cliente.

## Alcance

**Incluye:**

- Una migración que agrega la columna `config` a `templates`.
- Cuatro archivos de fuente en el repositorio, con sus licencias: Raleway Bold, Montserrat Medium, Montserrat Bold y Square Peg.
- Una página **Textos** por plantilla, en `/templates/[id]/texts`. Para cada uno de los dos textos (nombre y cumpleaños) define la fuente, el tamaño, el color, las mayúsculas, la posición del centro y el ancho máximo.
- Una vista previa en esa página, hecha con el mismo código que genera la felicitación real, con un nombre de ejemplo corto y uno largo.
- Una plantilla sin textos guardados no genera felicitaciones. La lista la marca con "Sin textos".
- Después de crear una plantilla, o de cambiar su fondo, el usuario llega a su página Textos.
- Nombres largos: el tamaño de letra baja hasta un mínimo y después el nombre pasa a dos líneas.
- Selección de la plantilla de un cliente ([BR-06](../../docs/es/business-rules.md)).
- Una acción **Ver felicitación** en los clientes activos. Abre `/clients/[id]/greeting`, con la imagen y un botón para descargarla.
- Tres dependencias: `sharp`, `opentype.js` y `@types/opentype.js` (solo de desarrollo).
- Actualización de los documentos globales que cambia esta spec, con sus copias en `docs/es/`.

**Fuera de alcance (para specs futuras):**

- Enviar la felicitación, y la pantalla "Cumpleaños" (`08-manual-send`).
- Colocar los textos arrastrándolos sobre la imagen. Un editor visual está fuera del MVP.
- Espaciado entre letras, alineación a la izquierda o derecha, rotación, sombras y más de dos textos.
- Subir fuentes, o agregarlas desde una pantalla.
- Editar la felicitación de un solo cliente (otro nombre, otra fecha).
- Guardar las imágenes generadas. Se generan al pedirlas.
- Generar muchas felicitaciones a la vez (`11-daily-greeting`).

## Modelo de datos

### Migración `supabase/migrations/<timestamp>_template_config.sql`

El timestamp debe ser posterior a `20261222120100_company_deletion_templates.sql`.

```sql
-- Text settings of the greeting. Null means "not configured yet".
alter table templates add column config jsonb
  check (config is null or jsonb_typeof(config) = 'object');
```

Las políticas y permisos que ya tiene `templates` cubren la columna nueva. `create_template` no cambia: una plantilla nueva empieza con `config` en null.

### Configuración de textos

`src/lib/domain/template-config.ts`, puro, con pruebas. El tipo sale del esquema de Zod:

```ts
type FontId = "raleway-bold" | "montserrat-medium" | "montserrat-bold" | "square-peg";

type TextSettings = {
  font: FontId;
  size: number;        // píxeles, entero, 16 a 200
  color: string;       // "#rrggbb"
  uppercase: boolean;
  centerX: number;     // píxeles, entero, 0 a 1700
  centerY: number;     // píxeles, entero, 0 a 1100
  maxWidth: number;    // píxeles, entero, 100 a 1700
};

type TemplateConfig = { name: TextSettings; birthday: TextSettings };

templateConfigSchema                                       // también revisa que la caja del texto quede dentro de la imagen
DEFAULT_TEMPLATE_CONFIG: TemplateConfig                    // valores iniciales del formulario
parseTemplateConfig(raw: unknown): TemplateConfig | null   // null si falta o no es válida
```

- Las coordenadas son píxeles de la imagen de 1700×1100, con el origen arriba a la izquierda.
- Los textos siempre van centrados en (`centerX`, `centerY`), como en los tres diseños.
- La caja está dentro de la imagen cuando `centerX - maxWidth / 2 >= 0` y `centerX + maxWidth / 2 <= 1700`.
- Una `config` guardada que no pasa el esquema cuenta como no configurada.

Valores iniciales del formulario:

| Texto | Fuente | Tamaño | Color | Mayúsculas | Centro | Ancho máximo |
|---|---|---|---|---|---|---|
| name | `montserrat-bold` | 48 | `#1f2937` | no | 850, 550 | 800 |
| birthday | `montserrat-medium` | 40 | `#1f2937` | no | 850, 640 | 800 |

Valores de partida para los tres diseños reales. Las posiciones y los colores se midieron en las muestras; los tamaños y anchos son estimaciones por ajustar en la vista previa:

| Diseño | Texto | Fuente | Tamaño | Color | Mayúsculas | Centro | Ancho máximo |
|---|---|---|---|---|---|---|---|
| Innova | name | `raleway-bold` | 44 | `#004aad` | no | 1283, 512 | 700 |
| Innova | birthday | `raleway-bold` | 44 | `#004aad` | no | 1272, 926 | 500 |
| Defentia | name | `montserrat-bold` | 54 | `#882c54` | sí | 573, 717 | 720 |
| Defentia | birthday | `montserrat-medium` | 42 | `#882c54` | sí | 573, 841 | 600 |
| TPVs | name | `square-peg` | 140 | `#a91420` | no | 795, 345 | 700 |
| TPVs | birthday | `montserrat-bold` | 44 | `#c92832` | sí | 752, 487 | 500 |

### Funciones de dominio

Puras, en `src/lib/domain/`, con pruebas:

```ts
// template-selection.ts
selectTemplate<T extends { audience: Audience }>(gender: Gender, activeTemplates: T[]): T | null   // BR-06

// greeting-text.ts
const MIN_SIZE_RATIO = 0.6;
const FIT_MARGIN = 0.97;
formatBirthday(birthDate: string, year: number): string   // ("1990-12-09", 2026) → "9 de diciembre de 2026"
fitText(text: string, settings: TextSettings, measure: (text: string, size: number) => number):
  | { ok: true; lines: string[]; size: number }
  | { ok: false }

// greeting-error.ts
type GreetingError = "client-inactive" | "no-template" | "no-texts" | "name-too-long"
  | "birthday-too-long" | "unsupported-characters" | "background-missing";
greetingErrorMessage(error: GreetingError): string   // ver Texto de la interfaz
greetingFileName(fullName: string): string           // "José Muñoz" → "felicitacion-jose-munoz.jpg"
```

**Texto del cumpleaños.** Muestra el día y el mes de `birth_date`, y después el año de la felicitación: el año actual en America/Mexico_City, nunca el año de nacimiento. "9 de diciembre de 2026" es un ejemplo para una felicitación hecha en 2026. Un cliente nacido el 29 de febrero siempre muestra "29 de febrero", seguido del año de la felicitación, incluso en los años en que se le felicita el 28 ([BR-05](../../docs/es/business-rules.md)).

**Mayúsculas.** Se aplica `toLocaleUpperCase("es-MX")` antes de medir. Sin esa opción, el nombre aparece como se capturó.

**Regla de ajuste.** El ancho útil es `maxWidth * FIT_MARGIN`.

1. Usar el tamaño entero más grande, desde `size` hasta `ceil(size * MIN_SIZE_RATIO)`, con el que el texto cabe en una línea.
2. Si ninguno cabe, usar el tamaño mínimo y dos líneas. Se parte en el espacio que deja lo más angosta posible la línea más ancha.
3. Si no cabe en dos líneas, o no hay un espacio donde partir, devolver `{ ok: false }`. La felicitación informa `name-too-long` para el nombre y `birthday-too-long` para el texto de cumpleaños.

El texto nunca se corta. Las dos líneas se centran en el mismo `centerY`, con un interlineado de 1.1.

### Fuentes y generación

`src/lib/images/` (solo servidor):

```ts
// fonts.ts: lee cada archivo de fuente una vez y lo mantiene en memoria
getFontData(font: FontId): Promise<Buffer>
measureText(font: FontId, text: string, size: number): Promise<number>
hasEveryCharacter(font: FontId, text: string): Promise<boolean>

// greeting-image.tsx
type GreetingData = { fullName: string; birthDate: string; year: number };   // year: el año de la felicitación (ver "Texto del cumpleaños")
layoutGreeting(config: TemplateConfig, data: GreetingData):
  Promise<{ ok: true; layout: GreetingLayout } | { ok: false; error: GreetingError }>
renderGreeting(background: Uint8Array, layout: GreetingLayout): Promise<Buffer>   // JPG
```

- `measureText` suma los anchos de avance de los glifos con `opentype.js`. En la prueba, coincidió con el ancho dibujado por `next/og` con menos de 1% de diferencia en Raleway y Montserrat, y menos de 3% en Square Peg. `FIT_MARGIN` cubre esa diferencia.
- `measureText` y `hasEveryCharacter` son asíncronas porque leen un archivo. `layoutGreeting` carga primero las fuentes y le pasa a `fitText` una medición síncrona.
- **`layoutGreeting` llama a `hasEveryCharacter` para los dos textos antes de dibujar nada.** Si falta un carácter, devuelve `unsupported-characters`. `renderGreeting` solo acepta un acomodo terminado, así que `next/og` nunca necesita buscar una fuente fuera.
- `renderGreeting` dibuja solo los textos con `next/og`, sobre una imagen transparente de 1700×1100. Después, `sharp` convierte el fondo a sRGB, pone los textos encima y genera un JPG a calidad 90 con color 4:4:4.
- Los archivos de fuente deben ser los `.ttf` estáticos completos. Los que entrega la API de CSS de Google Fonts no traen letras como Ł y Š, y `next/og` no admite fuentes variables.
- `next.config.ts` agrega la carpeta de fuentes a `outputFileTracingIncludes`, para que los archivos lleguen a las funciones de Vercel.

### Felicitación de un cliente

`src/lib/greetings.ts` (solo servidor) une los datos y el código de imágenes. Lo usan tanto la página como la ruta de la imagen:

```ts
prepareGreeting(client: ClientRow): Promise<
  | { ok: true; template: { id: string; name: string; backgroundPath: string }; layout: GreetingLayout }
  | { ok: false; error: GreetingError; templateId?: string }>
generateGreeting(client: ClientRow): Promise<
  { ok: true; image: Buffer } | { ok: false; error: GreetingError }>
```

`prepareGreeting` revisa en este orden: que el cliente esté activo ([BR-11](../../docs/es/business-rules.md)), que haya una plantilla seleccionada (BR-06), que sus textos estén configurados y que los textos quepan. Si la plantilla seleccionada no tiene textos, el resultado es `no-texts`. No recurre a la plantilla Universal.

### Acceso a datos

`src/lib/db/templates.ts`:

```ts
insertTemplate(input, replaceId?): Promise<{ ok: true; id: string } | { ok: false; reason: "conflict" }>   // ahora devuelve el id
listActiveTemplates(internalCompanyId): Promise<Tables<"templates">[]>
saveTemplateConfig(id, config: TemplateConfig): Promise<boolean>   // false si no se encontró
```

### Server Actions

| Archivo | Acción | Hace |
|---|---|---|
| `templates/actions.ts` | `createTemplate(formData)` | Su resultado correcto pasa a ser `{ ok: true; id }`. |
| `templates/actions.ts` | `updateTemplate(id, formData)` | Su resultado correcto pasa a ser `{ ok: true; id; backgroundChanged }`. `config` se conserva. |
| `templates/[id]/texts/actions.ts` | `saveTemplateTexts(id, input)` | Revisa la sesión, valida el id y los valores, guarda `config` y revalida `/templates`. Devuelve los errores por campo. |

### Rutas

Las dos revisan la sesión con `getUser()` y responden 401 si no la hay. El proxy redirige antes esas peticiones a `/login`, así que esta es una segunda revisión. Las dos envían `Cache-Control: private, no-store`.

| Ruta | Responde |
|---|---|
| `GET /templates/[id]/preview?config=<JSON>&sample=short\|long` | El JPG de la vista previa con los valores de la URL, guardados o no. 404 si la plantilla no existe, 400 si los valores no son válidos, y 422 con el mensaje de un `GreetingError`. |
| `GET /clients/[id]/greeting/image` | La felicitación del cliente en JPG. Con `?download=1` se envía como archivo adjunto con el nombre de `greetingFileName`. 404 si el cliente no existe, y 422 con el mensaje de un `GreetingError`. |

Datos de ejemplo de la vista previa, todos inventados: "María López" (corto), "María Fernanda de los Ángeles González Rodríguez" (largo) y el cumpleaños `1990-09-30`, cuyo texto es de los más largos.

### Pantallas

**Página Textos.** Dos grupos de campos, "Nombre" y "Cumpleaños", junto a la vista previa. En el teléfono, la vista previa va arriba de los campos.

- La vista previa se pide 400 ms después del último cambio. Mientras carga, la imagen anterior sigue visible, atenuada.
- Una respuesta anterior nunca reemplaza a una más nueva.
- Los valores que no pasan el esquema muestran su error de campo y no piden vista previa.
- Si el servidor responde 422, su mensaje aparece en lugar de la imagen.
- "Guardar" guarda y regresa a la lista. "Cancelar" regresa sin guardar.
- Aparece un aviso mientras la plantilla no tenga textos guardados.

**Página de la felicitación.** Muestra el nombre del cliente, la plantilla usada, la imagen y "Descargar". Si no se puede generar, muestra el mensaje en lugar de la imagen. Para `no-texts` enlaza a la página Textos; para `no-template`, a Plantillas.

### Texto de la interfaz (español)

| Dónde | Texto |
|---|---|
| Acción de la fila de plantilla y título de la página | "Textos" · "Textos de «Name»" |
| Etiqueta | "Sin textos" |
| Grupos de campos | "Nombre", "Cumpleaños" |
| Campos | "Fuente", "Tamaño (px)", "Color", "Mayúsculas", "Centro horizontal (px)", "Centro vertical (px)", "Ancho máximo (px)" |
| Fuentes | "Raleway negrita", "Montserrat media", "Montserrat negrita", "Square Peg (manuscrita)" |
| Vista previa | "Vista previa"; "Nombre corto", "Nombre largo"; texto alternativo "Vista previa de la felicitación" |
| Sin configurar | "Esta plantilla no genera felicitaciones hasta que guardes sus textos." |
| Errores de campo | "Elige una fuente." · "Escribe un número entero entre MIN y MAX." · "Escribe un color como #004aad." · "El texto se sale de la imagen: reduce el ancho máximo o mueve el centro." |
| Falla de la vista previa | "No se pudo generar la vista previa. Vuelve a intentarlo." |
| Botones y aviso | "Guardar", "Cancelar" · "Textos guardados." |
| Acción de la fila de cliente y título de la página | "Ver felicitación" · "Felicitación de Name" |
| Página de la felicitación | "Plantilla: Name" · "Descargar" · "Configurar textos" · "Ir a Plantillas" · texto alternativo "Felicitación de Name" |

`greetingErrorMessage`:

| Error | Texto |
|---|---|
| `client-inactive` | "El cliente está inactivo. Reactívalo para generar su felicitación." |
| `no-template` | "No hay una plantilla activa para este cliente en su empresa interna." |
| `no-texts` | "La plantilla de este cliente todavía no tiene textos configurados." |
| `name-too-long` | "El nombre no cabe en la plantilla. Aumenta el ancho máximo o reduce el tamaño." |
| `birthday-too-long` | "La fecha de cumpleaños no cabe en la plantilla. Aumenta el ancho máximo o reduce el tamaño." |
| `unsupported-characters` | "El nombre tiene caracteres que la fuente de la plantilla no puede mostrar." |
| `background-missing` | "No se encontró la imagen de fondo de la plantilla. Vuelve a subirla." |

### Estructura resultante

```
next.config.ts                              + outputFileTracingIncludes para las fuentes
package.json                                + sharp, opentype.js, @types/opentype.js
supabase/migrations/<timestamp>_template_config.sql
src/
  app/(app)/
    templates/
      actions.ts                            resultados de createTemplate y updateTemplate
      _components/                          template-form.tsx (redirección), template-table.tsx (etiqueta),
                                            template-row-actions.tsx (+ "Textos")
      [id]/preview/route.ts
      [id]/texts/
        page.tsx, actions.ts
        _components/texts-form.tsx, text-fields.tsx, greeting-preview.tsx
    clients/
      _components/client-row-actions.tsx    + "Ver felicitación"
      [id]/greeting/page.tsx
      [id]/greeting/image/route.ts
  lib/
    greetings.ts
    domain/
      template-config.ts, template-selection.ts, greeting-text.ts, greeting-error.ts   cada uno con su .test.ts
    images/
      fonts.ts, greeting-image.tsx
      fonts/                                cuatro archivos .ttf y sus licencias OFL
    db/
      database.types.ts                     regenerado
      templates.ts                          cambia
```

## Plan de implementación

1. **Migración y tipos.** Crear `<timestamp>_template_config.sql` y ejecutar `npm run db:types`. Comprobar: `npm run db:reset` la aplica; las plantillas existentes tienen `config` en null; se rechaza un arreglo JSON; la aplicación funciona como antes.
2. **Configuración y selección.** Crear `template-config.ts` y `template-selection.ts` con pruebas. Las pruebas cubren cada límite, la caja fuera de la imagen, un valor guardado no válido y la tabla de BR-06. Comprobar: `npm test` pasa.
3. **Textos y errores.** Crear `greeting-text.ts` y `greeting-error.ts` con pruebas. Las pruebas usan una medición falsa y cubren: cabe a tamaño completo, cabe reducido, dos líneas, no cabe, una sola palabra larga, 29 de febrero y nombres de archivo con acentos. Comprobar: `npm test` pasa.
4. **Fuentes y generación.** Instalar las tres dependencias. Agregar los archivos de fuente con sus licencias, `fonts.ts`, `greeting-image.tsx` y la entrada de `next.config.ts`. Comprobar que cada fuente tiene todas las letras de "ÁÉÍÓÚÜÑáéíóúüñŁłŠšŽžČčŞşĞğİ". `npm run build` pasa.
5. **Ruta de la vista previa.** Crear `[id]/preview/route.ts`. Comprobar: con los valores de partida de los tres diseños reales, la imagen abierta en el navegador se parece a su muestra de Canva; el ejemplo largo usa una letra más chica o dos líneas; los valores no válidos devuelven 400.
6. **Página Textos.** Agregar `saveTemplateConfig`, `saveTemplateTexts`, la página y sus componentes. Comprobar: cambiar un campo actualiza la vista previa; guardar y volver a abrir conserva los valores; un id desconocido muestra la página de no encontrado.
7. **Lista y flujo de plantillas.** Agregar la acción "Textos" y la etiqueta "Sin textos". Hacer que `insertTemplate` y las dos acciones devuelvan los resultados nuevos, y redirigir desde el formulario. Comprobar: crear una plantilla abre su página Textos; cambiar solo el nombre regresa a la lista; cambiar el fondo abre Textos con los valores guardados.
8. **Felicitación del cliente.** Agregar `listActiveTemplates`, `greetings.ts`, la página de la felicitación, su ruta de imagen y la acción en la fila del cliente. Comprobar: ver y descargar la felicitación de una clienta, un cliente y uno sin género especificado; ver los mensajes de sin plantilla y sin textos.
9. **Documentación.** Actualizar cada documento y su copia en `docs/es/`, subiendo la versión y agregando una línea de "Cambios":
   - `docs/product-spec.md`: la etapa 2 pasa a Definida, con las decisiones de esta spec. La pregunta de la fuente sale de §7.
   - `docs/business-rules.md`: BR-05 indica la fecha escrita; BR-06 agrega el resultado "sin textos"; una nueva BR-15 contiene los textos de la felicitación y la regla de ajuste.
   - `docs/database.md`: la columna `config`.
   - `docs/architecture.md`: §1 y §7 (`next/og` para los textos, `sharp` para el JPG final), §2 (el diagrama dice PNG), §3 carpetas, y en §4 la regla de que los nombres de clientes nunca se envían a un servicio de fuentes.
   - `docs/ui-ux.md` §3: el formulario con vista previa en vivo.
   - `docs/glossary.md`: "Textos", y que la felicitación muestra el nombre y el cumpleaños. Este archivo es bilingüe y no tiene copia.
   - `docs/roadmap.md`: `06-templates` está `Implemented`, el estado de esta spec, y la fuente ya no bloquea la etapa 2.

   Comprobar: las copias en español coinciden con las versiones en inglés.

## Criterios de aceptación

- [ ] `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` pasan en local, y el flujo de CI pasa en el pull request.
- [ ] `npm run db:reset` aplica la migración sin errores, y las plantillas que ya existían tienen `config` en null.
- [ ] Una plantilla sin textos muestra "Sin textos" en la lista, en la tabla y en las tarjetas del teléfono. La etiqueta desaparece después de guardar.
- [x] Crear una plantilla abre su página Textos. Cambiar su fondo también, y conserva los valores guardados. Cambiar solo el nombre regresa a la lista.
- [x] La página Textos tiene los siete campos para cada uno de los dos textos, con los valores guardados, o los iniciales si no hay.
- [x] Cambiar un campo válido actualiza la vista previa sin guardar. Recargar sin guardar muestra los valores anteriores.
- [x] Un valor fuera de sus límites, un color no válido o una caja fuera de la imagen muestra su mensaje, y una petición falsificada con esos valores no guarda nada.
- [x] Con los valores de partida de los tres diseños reales, cada vista previa muestra el nombre y el cumpleaños en el mismo lugar, color y estilo de letra que su muestra de Canva (Square Peg reemplaza la letra manuscrita de TPVs).
- [x] "Mayúsculas" muestra "MARÍA LÓPEZ" y "30 DE SEPTIEMBRE DE 2026" (en 2026); sin ella, "María López" y "30 de septiembre de 2026".
- [x] Un nombre que no cabe al tamaño configurado se dibuja más chico, nunca por debajo del 60% de ese tamaño. Si aún no cabe, se dibuja en dos líneas. Ningún nombre se corta.
- [x] Un nombre que no cabe en dos líneas muestra el mensaje de `name-too-long` y no genera imagen.
- [x] Un texto de cumpleaños que no cabe en dos líneas muestra el mensaje de `birthday-too-long` y no genera imagen.
- [ ] Un cliente cuyo nombre tiene un carácter que la fuente no incluye (por ejemplo "李") muestra el mensaje de `unsupported-characters`. El servidor no hace ninguna petición a `fonts.googleapis.com`.
- [x] Un cliente nacido el 02-29 muestra "29 de febrero de 2026" (en 2026), con el año de la felicitación y no el de nacimiento.
- [x] Las cinco filas de la tabla de BR-06 pasan como pruebas unitarias.
- [x] "Ver felicitación" aparece solo en clientes activos. La URL de un cliente inactivo muestra el mensaje de `client-inactive`.
- [x] La página de la felicitación muestra la plantilla usada y la imagen. "Descargar" guarda un JPG de 1700×1100 con un nombre como `felicitacion-jose-munoz.jpg`.
- [x] Un cliente sin plantilla, y uno cuya plantilla no tiene textos, muestran cada uno su mensaje y su enlace.
- [x] Una plantilla con un fondo JPG en CMYK genera una felicitación con colores normales.
- [x] Las dos rutas de imagen no devuelven ninguna imagen sin sesión, y devuelven 404 con un id desconocido o no válido.
- [ ] En el preview de Vercel se genera una felicitación con cada una de las cuatro fuentes.
- [x] En una pantalla del ancho de un teléfono, las páginas Textos y de la felicitación no tienen desplazamiento horizontal.
- [ ] Cada módulo y símbolo exportado que se cree o cambie tiene su comentario TSDoc (excepto `src/components/ui/`, de terceros, y `database.types.ts`).
- [x] Los documentos del paso 9 y sus copias en `docs/es/` están actualizados.

## Decisiones

Lo marcado con *(decisión mía)* no se preguntó durante la definición y conviene revisarlo al leer esta spec.

- **Sí:** cada plantilla tiene su propia fuente, tamaño, color y posición. **No:** un solo estilo para todas, porque los tres diseños reales son distintos.
- **Sí:** Raleway, Montserrat y Square Peg, las fuentes más cercanas a los diseños reales. **No:** solo Montserrat, que cambia cómo se ven Innova y TPVs.
- **Sí:** Square Peg para el nombre manuscrito. Su trazo es parecido y es la más angosta de las cuatro comparadas sobre el diseño, así que caben mejor los nombres largos. **No:** Oooh Baby, más parecida en la inclinación pero más ancha. **No:** Sacramento, más ancha y redonda.
- **Sí:** campos numéricos con vista previa. **No:** arrastrar, que es un editor visual. **No:** valores definidos por un desarrollador, porque cada diseño nuevo dependería de uno.
- **Sí:** reducir la letra y después usar dos líneas. **No:** solo reducir, que deja muy chicos los nombres largos. **No:** dos líneas a tamaño completo, que pueden tapar el diseño.
- **Sí:** un mínimo del 60% del tamaño configurado, y ese mismo tamaño para dos líneas, para que el bloque sea pequeño. *(decisión mía)*
- **Sí:** un error cuando un nombre no cabe ni así. **No:** cortar el nombre o dibujar encima del diseño. *(decisión mía)*
- **Sí:** una casilla de mayúsculas por texto. **No:** una regla fija, porque Defentia usa mayúsculas e Innova no.
- **Sí:** una página Textos aparte, obligatoria para que una plantilla genere felicitaciones. **No:** posiciones por defecto que funcionen desde el inicio, que podrían enviar un nombre mal colocado. **No:** todo en un formulario, que necesitaría una vista previa antes de subir el fondo.
- **Sí:** cambiar el fondo conserva los textos y abre la página Textos para revisarlos. *(decisión mía)*
- **Sí:** si la plantilla seleccionada no tiene textos, mostrar el error. **No:** recurrir a la Universal, que oculta el problema. *(decisión mía)*
- **Sí:** "29 de febrero" siempre. **No:** "28 de febrero" en años no bisiestos, que hace que la imagen dependa del año.
- **Sí:** el año de la felicitación, como "9 de diciembre de 2026". **No:** el año de nacimiento, que revelaría la edad del cliente. **No:** sin año, como en el primer borrador. *(decidido después del primer borrador; cambia la regla "nunca el año" del primer borrador)*
- **Sí:** la felicitación de clientes reales en esta spec. **No:** esperar a la spec 08, porque descargarla ya es útil.
- **Sí:** JPG a calidad 90, mucho más ligero que PNG para correo y WhatsApp. *(el valor de calidad es decisión mía)*
- **Sí:** `next/og` para los textos y `sharp` para lo demás. Acepta fondos en CMYK y no pasa una imagen de 4 MB por `next/og`. **No:** solo `next/og`, que únicamente genera PNG. *(decisión mía)*
- **Sí:** `sharp` como dependencia directa. Ya está instalado a través de Next.js, pero ahora el código lo importa. *(decisión mía)*
- **Sí:** `opentype.js` para medir textos y detectar caracteres faltantes. **No:** estimar el ancho por el número de letras. **No:** dibujar varias veces hasta que quepa. *(decisión mía)*
- **Sí:** la vista previa se genera en el servidor con el código final. **No:** imitarla con CSS, que podría diferir de la imagen real. *(decisión mía)*
- **Sí:** generar al momento. **No:** guardar las imágenes, que quedarían desactualizadas al cambiar la plantilla o el cliente. *(decisión mía)*

## Riesgos

| Riesgo | Mitigación |
|---|---|
| El nombre de un cliente llega a Google por la búsqueda de fuentes de `next/og` | Los caracteres se revisan antes de dibujar; un criterio de aceptación vigila las peticiones |
| Las fuentes faltan en la función de Vercel, aunque funcione en local | `outputFileTracingIncludes`; un criterio de aceptación prueba las cuatro fuentes en el preview de Vercel |
| Reemplazar una plantilla activa deja a la empresa sin felicitaciones hasta guardar los textos nuevos | La página Textos se abre justo después de crear; la etiqueta "Sin textos" y el mensaje de error lo hacen visible |
| Dos líneas tapan otros textos del diseño | El bloque de dos líneas usa el tamaño mínimo; el ejemplo largo lo muestra antes de guardar |
| Es difícil encontrar un archivo estático completo de Raleway (una dirección probada devolvió 404) | El paso 4 revisa las letras de cada archivo; se puede exportar un archivo estático desde la fuente variable oficial |
| Muchas peticiones de vista previa al escribir | Espera de 400 ms; cada imagen tardó menos de 0.7 s en la prueba local |
| Datos personales en las imágenes generadas | Las rutas exigen sesión y las respuestas no se guardan en caché |

## Qué **no** está en esta spec

- Enviar felicitaciones, o la pantalla "Cumpleaños".
- Arrastrar textos sobre la imagen.
- Espaciado entre letras, otras alineaciones, efectos o textos extra.
- Subir fuentes.
- Cambiar los textos de una sola felicitación.
- Guardar las imágenes generadas, o generar muchas a la vez.

Cada una de esas cosas, si llega, va en su propia spec.
