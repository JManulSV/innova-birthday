# SPEC 07 — Greeting images

> **Status:** Implemented
> **Depends on:** SPEC 04, SPEC 06
> **Date:** 2026-12-23
> **Objective:** Let signed-in users set how each template writes the client's name and birthday, and view and download the finished greeting image of any active client.

## Why this spec exists

It closes Stage 2 ([roadmap](../docs/roadmap.md)). Spec 06 stores the backgrounds; this spec writes on them. Specs 08 (manual send) and 11 (daily greeting) reuse the image it generates.

The product spec expected one font for every greeting. The three real designs (Innova, Defentia and TPVs) use different fonts, colors and positions, so each template keeps its own text settings.

A test with `next/og` on the three real backgrounds, done while writing this spec, showed:

- Raleway and Montserrat look almost the same as the Canva designs, accents included.
- No font tried from Google Fonts matches the handwritten name of TPVs. Square Peg is the chosen substitute.
- A JPG at quality 90 weighs 0.23 to 0.40 MB. The same image in PNG weighs 1.4 to 2.0 MB.
- When a font lacks a character, `next/og` can request that text from Google Fonts. This must never happen with a client's name.

## Scope

**In:**

- One migration that adds the `config` column to `templates`.
- Four font files in the repository, with their licenses: Raleway Bold, Montserrat Medium, Montserrat Bold and Square Peg.
- A **Textos** page per template, at `/templates/[id]/texts`. For each of the two texts (name and birthday) it sets the font, size, color, uppercase, center position and maximum width.
- A preview on that page, made by the same code that makes the real greeting, with a short and a long sample name.
- A template without saved texts makes no greetings. The list marks it "Sin textos".
- After creating a template, or changing its background, the user lands on its Textos page.
- Long names: the letter size goes down to a minimum, then the name goes on two lines.
- Template selection for a client ([BR-06](../docs/business-rules.md#br-06-template-selection)).
- A **Ver felicitación** action on active clients. It opens `/clients/[id]/greeting`, with the image and a download button.
- Three dependencies: `sharp`, `opentype.js` and `@types/opentype.js` (development only).
- Updates to the global documents that this spec changes, with their `docs/es/` copies.

**Out of scope (for future specs):**

- Sending the greeting, and the "Cumpleaños" screen (`08-manual-send`).
- Placing the texts by dragging them over the image. A visual editor is outside the MVP.
- Letter spacing, left or right alignment, rotation, shadows and more than two texts.
- Uploading fonts, or adding fonts from a screen.
- Editing the greeting of one client (another name, another date).
- Storing generated images. They are made on demand.
- Generating many greetings at once (`11-daily-greeting`).

## Data model

### Migration `supabase/migrations/<timestamp>_template_config.sql`

The timestamp must be later than `20261222120100_company_deletion_templates.sql`.

```sql
-- Text settings of the greeting. Null means "not configured yet".
alter table templates add column config jsonb
  check (config is null or jsonb_typeof(config) = 'object');
```

The existing policies and grants of `templates` cover the new column. `create_template` does not change: a new template starts with `config` null.

### Text settings

`src/lib/domain/template-config.ts`, pure, with tests. The type comes from the Zod schema:

```ts
type FontId = "raleway-bold" | "montserrat-medium" | "montserrat-bold" | "square-peg";

type TextSettings = {
  font: FontId;
  size: number;        // pixels, integer, 16 to 200
  color: string;       // "#rrggbb"
  uppercase: boolean;
  centerX: number;     // pixels, integer, 0 to 1700
  centerY: number;     // pixels, integer, 0 to 1100
  maxWidth: number;    // pixels, integer, 100 to 1700
};

type TemplateConfig = { name: TextSettings; birthday: TextSettings };

templateConfigSchema                                       // also checks that the text box stays inside the image
DEFAULT_TEMPLATE_CONFIG: TemplateConfig                    // initial values of the form
parseTemplateConfig(raw: unknown): TemplateConfig | null   // null when missing or invalid
```

- Coordinates are pixels of the 1700×1100 image, with the origin at the top left.
- Texts are always centered on (`centerX`, `centerY`), as in the three designs.
- The box is inside the image when `centerX - maxWidth / 2 >= 0` and `centerX + maxWidth / 2 <= 1700`.
- A stored `config` that does not pass the schema counts as not configured.

Initial values of the form:

| Text | Font | Size | Color | Uppercase | Center | Maximum width |
|---|---|---|---|---|---|---|
| name | `montserrat-bold` | 48 | `#1f2937` | no | 850, 550 | 800 |
| birthday | `montserrat-medium` | 40 | `#1f2937` | no | 850, 640 | 800 |

Starting values for the three real designs. Positions and colors were measured on the samples; sizes and widths are estimates to adjust in the preview:

| Design | Text | Font | Size | Color | Uppercase | Center | Maximum width |
|---|---|---|---|---|---|---|---|
| Innova | name | `raleway-bold` | 44 | `#004aad` | no | 1283, 512 | 700 |
| Innova | birthday | `raleway-bold` | 44 | `#004aad` | no | 1272, 926 | 500 |
| Defentia | name | `montserrat-bold` | 54 | `#882c54` | yes | 573, 717 | 720 |
| Defentia | birthday | `montserrat-medium` | 42 | `#882c54` | yes | 573, 841 | 600 |
| TPVs | name | `square-peg` | 140 | `#a91420` | no | 795, 345 | 700 |
| TPVs | birthday | `montserrat-bold` | 44 | `#c92832` | yes | 752, 487 | 500 |

### Domain functions

Pure, in `src/lib/domain/`, with tests:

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
greetingErrorMessage(error: GreetingError): string   // see Interface text
greetingFileName(fullName: string): string           // "José Muñoz" → "felicitacion-jose-munoz.jpg"
```

**Birthday text.** It shows the day and month of `birth_date`, then the year of the greeting: the current year in America/Mexico_City, never the birth year. "9 de diciembre de 2026" is an example for a greeting made in 2026. A client born on February 29 always shows "29 de febrero", followed by the year of the greeting, even in the years when they are greeted on February 28 ([BR-05](../docs/business-rules.md#br-05-february-29)).

**Uppercase.** It uses `toLocaleUpperCase("es-MX")` before measuring. Without it, the name appears as it was captured.

**Fit rule.** The usable width is `maxWidth * FIT_MARGIN`.

1. Use the largest whole size, from `size` down to `ceil(size * MIN_SIZE_RATIO)`, at which the text fits on one line.
2. If none fits, use the minimum size and two lines. Split at the space that makes the wider line as narrow as possible.
3. If two lines do not fit, or there is no space to split at, return `{ ok: false }`. The greeting reports `name-too-long` for the name and `birthday-too-long` for the birthday text.

The text is never cut. Two lines are centered on the same `centerY`, with a line height of 1.1.

### Fonts and rendering

`src/lib/images/` (server-only):

```ts
// fonts.ts: reads each font file once and keeps it in memory
getFontData(font: FontId): Promise<Buffer>
measureText(font: FontId, text: string, size: number): Promise<number>
hasEveryCharacter(font: FontId, text: string): Promise<boolean>

// greeting-image.tsx
type GreetingData = { fullName: string; birthDate: string; year: number };   // year: the year of the greeting (see "Birthday text")
layoutGreeting(config: TemplateConfig, data: GreetingData):
  Promise<{ ok: true; layout: GreetingLayout } | { ok: false; error: GreetingError }>
renderGreeting(background: Uint8Array, layout: GreetingLayout): Promise<Buffer>   // JPG
```

- `measureText` adds up the glyph advance widths from `opentype.js`. In the test, this matched the width drawn by `next/og` within 1% for Raleway and Montserrat, and within 3% for Square Peg. `FIT_MARGIN` covers that difference.
- `measureText` and `hasEveryCharacter` are asynchronous because of the file read. `layoutGreeting` loads the fonts first and passes `fitText` a synchronous measure.
- **`layoutGreeting` calls `hasEveryCharacter` for both texts before anything is drawn.** If a character is missing it returns `unsupported-characters`. `renderGreeting` accepts only a finished layout, so `next/og` never needs to look for a font outside.
- `renderGreeting` draws only the texts with `next/og`, on a transparent 1700×1100 image. Then `sharp` converts the background to sRGB, puts the texts on top and encodes a JPG at quality 90 with 4:4:4 color.
- The font files must be the complete static `.ttf` files. The ones served by the Google Fonts CSS API lack letters such as Ł and Š, and `next/og` does not support variable fonts.
- `next.config.ts` adds the fonts folder to `outputFileTracingIncludes`, so the files reach the Vercel functions.

### Greeting of a client

`src/lib/greetings.ts` (server-only) joins the data and the image code. The page and the image route both use it:

```ts
prepareGreeting(client: ClientRow): Promise<
  | { ok: true; template: { id: string; name: string; backgroundPath: string }; layout: GreetingLayout }
  | { ok: false; error: GreetingError; templateId?: string }>
generateGreeting(client: ClientRow): Promise<
  { ok: true; image: Buffer } | { ok: false; error: GreetingError }>
```

`prepareGreeting` checks in this order: the client is active ([BR-11](../docs/business-rules.md#br-11-active-clients-only)), a template is selected (BR-06), its texts are configured, and the texts fit. If the selected template has no texts, the result is `no-texts`. It does not fall back to the Universal template.

### Data access

`src/lib/db/templates.ts`:

```ts
insertTemplate(input, replaceId?): Promise<{ ok: true; id: string } | { ok: false; reason: "conflict" }>   // now returns the id
listActiveTemplates(internalCompanyId): Promise<Tables<"templates">[]>
saveTemplateConfig(id, config: TemplateConfig): Promise<boolean>   // false when not found
```

### Server Actions

| File | Action | Does |
|---|---|---|
| `templates/actions.ts` | `createTemplate(formData)` | Its success result becomes `{ ok: true; id }`. |
| `templates/actions.ts` | `updateTemplate(id, formData)` | Its success result becomes `{ ok: true; id; backgroundChanged }`. `config` is kept. |
| `templates/[id]/texts/actions.ts` | `saveTemplateTexts(id, input)` | Checks the session, validates the id and the values, saves `config` and revalidates `/templates`. Returns the errors per field. |

### Route handlers

Both check the session with `getUser()` and answer 401 without one. The proxy redirects those requests to `/login` first, so this is a second check. Both send `Cache-Control: private, no-store`.

| Route | Answers |
|---|---|
| `GET /templates/[id]/preview?config=<JSON>&sample=short\|long` | The preview JPG with the values in the URL, saved or not. 404 for an unknown template, 400 for invalid values, and 422 with the message of a `GreetingError`. |
| `GET /clients/[id]/greeting/image` | The client's greeting as JPG. With `?download=1` it is sent as an attachment named with `greetingFileName`. 404 for an unknown client, and 422 with the message of a `GreetingError`. |

Preview samples, all made up: "María López" (short), "María Fernanda de los Ángeles González Rodríguez" (long), and the birthday `1990-09-30`, whose text is among the longest.

### Screens

**Textos page.** Two groups of fields, "Nombre" and "Cumpleaños", next to the preview. On a phone the preview goes above the fields.

- The preview is requested 400 ms after the last change. While it loads, the previous image stays visible, dimmed.
- An older answer never replaces a newer one.
- Values that do not pass the schema show their field error and do not request a preview.
- If the server answers 422, its message appears in place of the image.
- "Guardar" saves and returns to the list. "Cancelar" returns without saving.
- A message appears while the template has no saved texts.

**Greeting page.** It shows the client's name, the template used, the image and "Descargar". If the greeting cannot be made, it shows the message instead of the image. For `no-texts` it links to the Textos page; for `no-template` it links to Plantillas.

### Interface text (Spanish)

| Where | Text |
|---|---|
| Template row action and page title | "Textos" · "Textos de «Name»" |
| Badge | "Sin textos" |
| Field groups | "Nombre", "Cumpleaños" |
| Fields | "Fuente", "Tamaño (px)", "Color", "Mayúsculas", "Centro horizontal (px)", "Centro vertical (px)", "Ancho máximo (px)" |
| Fonts | "Raleway negrita", "Montserrat media", "Montserrat negrita", "Square Peg (manuscrita)" |
| Preview | "Vista previa"; "Nombre corto", "Nombre largo"; alternative text "Vista previa de la felicitación" |
| Not configured | "Esta plantilla no genera felicitaciones hasta que guardes sus textos." |
| Field errors | "Elige una fuente." · "Escribe un número entero entre MIN y MAX." · "Escribe un color como #004aad." · "El texto se sale de la imagen: reduce el ancho máximo o mueve el centro." |
| Preview failed | "No se pudo generar la vista previa. Vuelve a intentarlo." |
| Buttons and toast | "Guardar", "Cancelar" · "Textos guardados." |
| Client row action and page title | "Ver felicitación" · "Felicitación de Name" |
| Greeting page | "Plantilla: Name" · "Descargar" · "Configurar textos" · "Ir a Plantillas" · alternative text "Felicitación de Name" |

`greetingErrorMessage`:

| Error | Text |
|---|---|
| `client-inactive` | "El cliente está inactivo. Reactívalo para generar su felicitación." |
| `no-template` | "No hay una plantilla activa para este cliente en su empresa interna." |
| `no-texts` | "La plantilla de este cliente todavía no tiene textos configurados." |
| `name-too-long` | "El nombre no cabe en la plantilla. Aumenta el ancho máximo o reduce el tamaño." |
| `birthday-too-long` | "La fecha de cumpleaños no cabe en la plantilla. Aumenta el ancho máximo o reduce el tamaño." |
| `unsupported-characters` | "El nombre tiene caracteres que la fuente de la plantilla no puede mostrar." |
| `background-missing` | "No se encontró la imagen de fondo de la plantilla. Vuelve a subirla." |

### Resulting structure

```
next.config.ts                              + outputFileTracingIncludes for the fonts
package.json                                + sharp, opentype.js, @types/opentype.js
supabase/migrations/<timestamp>_template_config.sql
src/
  app/(app)/
    templates/
      actions.ts                            createTemplate and updateTemplate results
      _components/                          template-form.tsx (redirect), template-table.tsx (badge),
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
      template-config.ts, template-selection.ts, greeting-text.ts, greeting-error.ts   each with its .test.ts
    images/
      fonts.ts, greeting-image.tsx
      fonts/                                four .ttf files and their OFL licenses
    db/
      database.types.ts                     regenerated
      templates.ts                          changed
```

## Implementation plan

1. **Migration and types.** Create `<timestamp>_template_config.sql` and run `npm run db:types`. Check: `npm run db:reset` applies it; existing templates have `config` null; a JSON array is rejected; the app works as before.
2. **Settings and selection.** Create `template-config.ts` and `template-selection.ts` with tests. The tests cover each limit, the box outside the image, an invalid stored value, and the BR-06 table. Check: `npm test` passes.
3. **Texts and errors.** Create `greeting-text.ts` and `greeting-error.ts` with tests. The tests use a fake measure and cover: fits at full size, fits reduced, two lines, does not fit, one long word, February 29, and file names with accents. Check: `npm test` passes.
4. **Fonts and rendering.** Install the three dependencies. Add the font files with their licenses, `fonts.ts`, `greeting-image.tsx` and the `next.config.ts` entry. Check that each font has every letter of "ÁÉÍÓÚÜÑáéíóúüñŁłŠšŽžČčŞşĞğİ". `npm run build` passes.
5. **Preview route.** Create `[id]/preview/route.ts`. Check: with the starting values of the three real designs, the image opened in the browser looks like its Canva sample; the long sample uses a smaller letter or two lines; invalid values return 400.
6. **Textos page.** Add `saveTemplateConfig`, `saveTemplateTexts`, the page and its components. Check: changing a field updates the preview; saving and reopening keeps the values; an unknown id shows the not-found page.
7. **Templates list and flow.** Add the "Textos" action and the "Sin textos" badge. Make `insertTemplate` and the two actions return the new results, and redirect from the form. Check: creating a template opens its Textos page; changing only the name returns to the list; changing the background opens Textos with the saved values.
8. **Client greeting.** Add `listActiveTemplates`, `greetings.ts`, the greeting page, its image route and the client row action. Check: view and download the greeting of a female, a male and an unspecified client; see the messages for no template and for no texts.
9. **Documentation.** Update each document and its `docs/es/` copy, bumping the version and adding a "Changes" line:
   - `docs/product-spec.md`: Stage 2 becomes Defined, with the decisions of this spec. The font question leaves §7.
   - `docs/business-rules.md`: BR-05 states the printed date; BR-06 adds the "no texts" result; a new BR-15 holds the greeting texts and the fit rule.
   - `docs/database.md`: the `config` column.
   - `docs/architecture.md`: §1 and §7 (`next/og` for the texts, `sharp` for the final JPG), §2 (the diagram says PNG), §3 folders, and in §4 the rule that client names are never sent to a font service.
   - `docs/ui-ux.md` §3: the form with a live preview.
   - `docs/glossary.md`: "Textos", and the greeting shows the name and the birthday. This file is bilingual and has no copy.
   - `docs/roadmap.md`: `06-templates` is `Implemented`, the status of this spec, and the font no longer blocks Stage 2.

   Check: the Spanish copies match the English ones.

## Acceptance criteria

- [ ] `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass locally, and the CI workflow passes on the pull request.
- [ ] `npm run db:reset` applies the migration with no errors, and templates that existed before have `config` null.
- [ ] A template without texts shows "Sin textos" in the list, in the table and in the phone cards. The badge disappears after saving.
- [x] Creating a template opens its Textos page. Changing its background does too, and keeps the saved values. Changing only the name returns to the list.
- [x] The Textos page has the seven fields for each of the two texts, with the saved values, or the initial ones if there are none.
- [x] Changing a valid field updates the preview without saving. Reloading without saving shows the previous values.
- [x] A value outside its limits, an invalid color or a box outside the image shows its message, and a forged request with those values saves nothing.
- [x] With the starting values for the three real designs, each preview shows the name and the birthday in the same place, color and letter style as its Canva sample (Square Peg replaces the handwriting of TPVs).
- [x] "Mayúsculas" shows "MARÍA LÓPEZ" and "30 DE SEPTIEMBRE DE 2026" (in 2026); without it, "María López" and "30 de septiembre de 2026".
- [x] A name that does not fit at the configured size is drawn smaller, never under 60% of that size. If it still does not fit, it is drawn on two lines. No name is cut.
- [x] A name that does not fit on two lines shows the `name-too-long` message and makes no image.
- [x] A birthday text that does not fit on two lines shows the `birthday-too-long` message and makes no image.
- [ ] A client whose name has a character missing from the font (for example "李") shows the `unsupported-characters` message. The server makes no request to `fonts.googleapis.com`.
- [x] A client born on 02-29 shows "29 de febrero de 2026" (in 2026), with the year of the greeting and not the birth year.
- [x] The five rows of the BR-06 table pass as unit tests.
- [x] "Ver felicitación" appears on active clients only. The URL of an inactive client shows the `client-inactive` message.
- [x] The greeting page shows the template used and the image. "Descargar" saves a 1700×1100 JPG named like `felicitacion-jose-munoz.jpg`.
- [x] A client with no template, and one whose template has no texts, each show their message and link.
- [x] A template with a CMYK JPG background makes a greeting with normal colors.
- [x] The two image routes return no image without a session, and 404 for an unknown or invalid id.
- [ ] In the Vercel preview, a greeting is generated with each of the four fonts.
- [x] On a phone-width screen, the Textos and greeting pages have no horizontal scroll.
- [ ] Every created or changed module and exported symbol has its TSDoc comment (vendored `src/components/ui/` and `database.types.ts` excluded).
- [x] The documents in step 9 and their `docs/es/` copies are updated.

## Decisions

Items marked *(my decision)* were not asked during the definition and should be checked when reviewing this spec.

- **Yes:** each template has its own font, size, color and position. **No:** one style for all, because the three real designs differ.
- **Yes:** Raleway, Montserrat and Square Peg, the fonts closest to the real designs. **No:** only Montserrat, which changes how Innova and TPVs look.
- **Yes:** Square Peg for the handwritten name. Its stroke is similar and it is the narrowest of the four compared on the design, so long names fit better. **No:** Oooh Baby, closer in slant but wider. **No:** Sacramento, wider and rounder.
- **Yes:** number fields with a preview. **No:** dragging, which is a visual editor. **No:** values set by a developer, which makes every new design depend on one.
- **Yes:** reduce the letter, then use two lines. **No:** only reducing, which makes long names too small. **No:** two lines at full size, which can cover the design.
- **Yes:** a minimum of 60% of the configured size, and that same size for two lines, so the block stays small. *(my decision)*
- **Yes:** an error when a name does not fit even so. **No:** cutting the name or drawing over the design. *(my decision)*
- **Yes:** an uppercase checkbox per text. **No:** one fixed rule, because Defentia uses uppercase and Innova does not.
- **Yes:** a separate Textos page, required before a template makes greetings. **No:** default positions that work from the start, which could send a badly placed name. **No:** everything in one form, which would need a preview before the background is uploaded.
- **Yes:** changing the background keeps the texts and opens the Textos page to check them. *(my decision)*
- **Yes:** if the selected template has no texts, show the error. **No:** falling back to Universal, which hides the problem. *(my decision)*
- **Yes:** "29 de febrero" always. **No:** "28 de febrero" in non-leap years, which makes the image depend on the year.
- **Yes:** the year of the greeting, such as "9 de diciembre de 2026". **No:** the birth year, which would reveal the client's age. **No:** no year at all, as first written. *(decided by the user after the first draft; it changes the "never the year" rule of the first draft)*
- **Yes:** the greeting of real clients in this spec. **No:** waiting for spec 08, because downloading is already useful.
- **Yes:** JPG at quality 90, much lighter than PNG for email and WhatsApp. *(the quality value is my decision)*
- **Yes:** `next/og` for the texts and `sharp` for the rest. It handles CMYK backgrounds and does not pass a 4 MB image through `next/og`. **No:** `next/og` alone, which only makes PNG. *(my decision)*
- **Yes:** `sharp` as a direct dependency. It is already installed through Next.js, but the code now imports it. *(my decision)*
- **Yes:** `opentype.js` to measure texts and find missing characters. **No:** estimating the width from the number of letters. **No:** drawing repeatedly until it fits. *(my decision)*
- **Yes:** the preview is made on the server with the final code. **No:** imitating it with CSS, which could differ from the real image. *(my decision)*
- **Yes:** generating on demand. **No:** storing the images, which would go stale when the template or the client changes. *(my decision)*

## Risks

| Risk | Mitigation |
|---|---|
| A client's name reaches Google through the font fallback of `next/og` | Characters are checked before drawing; an acceptance criterion watches for requests |
| The fonts are missing in the Vercel function, although it works locally | `outputFileTracingIncludes`; an acceptance criterion tries the four fonts in the Vercel preview |
| Replacing an active template leaves the company without greetings until the new texts are saved | The Textos page opens right after creating; the "Sin textos" badge and the error message make it visible |
| Two lines cover other texts of the design | The two-line block uses the minimum size; the long sample shows it before saving |
| A complete static file of Raleway is hard to find (one address tried returned 404) | Step 4 checks the letters of each file; a static file can be exported from the official variable font |
| Many preview requests while typing | 400 ms wait; each image took under 0.7 s in the local test |
| Personal data in generated images | Routes require a session and answers are not cached |

## What is **not** in this spec

- Sending greetings, or the "Cumpleaños" screen.
- Dragging texts over the image.
- Letter spacing, other alignments, effects or extra texts.
- Uploading fonts.
- Changing the texts of a single greeting.
- Storing generated images, or making many at once.

Each one of those, if it lands, goes in its own spec.
