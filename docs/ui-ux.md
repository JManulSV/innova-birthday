**English** · [Español](es/ui-ux.md)

# InnovaBirthday: UI/UX (v0.12)

Derived from [product-spec.md](product-spec.md) v0.14. Global principles, navigation and common patterns. The exact behavior of each screen is defined in the spec of its stage.

**Changes v0.12:** [spec 12](../specs/12-holidays.md) makes the Feriados screen a calendar of one year (§2), and adds to §3 the list by year, the notice of missing official holidays and the holiday name in Cumpleaños.

**Changes v0.11:** [spec 11](../specs/11-send-history.md) adds the Historial screen to §2, between Plantillas and Ajustes, and two patterns to §3: the send result badges, with the cause of a failure in Spanish instead of the text from Resend, and the list controls without a status filter.

**Changes v0.10:** [spec 09](../specs/09-manual-send.md) moves Ajustes to Stage 3 (§2) and adds to §3 the confirmation for a repeated send and the send badges of the Cumpleaños list. The send button is on the greeting page, not on the Cumpleaños screen.

**Changes v0.9:** [spec 08](../specs/08-birthdays-screen.md) makes Cumpleaños the home page (§2), with the Day, Week and Month views. §3 adds lists by period: no pages, period navigation that keeps the company filter, and a direct link when a row has one action.

**Changes v0.8:** §3 adds the live preview: a form that changes an image shows it next to the fields, made by the same code as the real image ([spec 07](../specs/07-greeting-images.md)).

**Changes v0.7:** §3 adds file upload and thumbnails: the template form checks a background in the browser (type and size) before sending, and the server checks it again, dimensions included; each list shows a small thumbnail of the file; a dialog asks before a new or reactivated template replaces the active one ([BR-14](business-rules.md#br-14-one-active-template-per-company-and-audience)); the delete pattern counts templates too ([spec 06](../specs/06-templates.md)).

**Changes v0.6:** §3 the “Delete / deactivate” pattern adds permanent deletion ([spec 05](../specs/05-physical-deletion.md)): Eliminar comes last in the row menu, after a separator; the dialog names the item, says it cannot be undone, and suggests Desactivar on an active row; a company with clients shows how many clients will be deleted and requires its exact name to be typed.

**Changes v0.5:** §3 a list can add its own filters (the clients list filters by birth month and by its two companies) in a GET form that keeps the search, the status and the other filters; a company with active clients is refused deactivation with the count ([spec 04](../specs/04-clients.md)).

**Changes v0.4:** §3 the client company list and form follow the same patterns; an optional multi-line field (notes) stores an empty value as nothing, and the list controls are shared components ([spec 03](../specs/03-client-companies.md)).

**Changes v0.3:** §3 lists get search in `?q=`, the status filter Activas / Inactivas / Todas in `?status=`, server-side pagination of 25 rows in `?page=`, and phone cards; reactivation asks for no confirmation ([spec 02](../specs/02-internal-companies.md)).

**Changes v0.2:** §2 home before Stage 1 is the `/` placeholder; the side menu becomes a collapsible top bar on mobile ([spec 01](../specs/01-base-and-auth.md)).

## 1. Principles
- **Simple first:** few screens, few options, obvious actions. Internal tool for a small team.
- **Interface in Spanish (es-MX).** Terms come from the Spanish column of [glossary.md](glossary.md).
- **Desktop first**, usable on a phone (lists become stacked cards, no horizontal scroll on forms).
- **Built with Tailwind CSS + shadcn/ui** components, without custom design beyond the brand colors and logo, if any.
- **Never lose work by surprise:** confirm destructive actions; keep form data when validation fails.
- **Accessibility basics:** labels on every field, visible focus, sufficient contrast, keyboard-friendly.

## 2. Navigation
Side menu after login; on mobile it becomes a collapsible top bar. Spanish labels as they appear in the interface:

| Menu item | Screen | Stage |
|---|---|---|
| — | Iniciar sesión (`/login`) | 0 |
| Cumpleaños | Day / Week / Month: the birthdays of each period, with the greeting link (spec 08); the send button is on the greeting page (spec 09) | 3 |
| Clientes | Client list, create, edit | 1 |
| Empresas internas | Internal company list and form | 1 |
| Empresas cliente | Client company list and form | 1 |
| Plantillas | Templates per internal company, preview | 2 |
| Feriados | Holiday calendar of one year: add (with an end date for a range), edit, delete, and load the official holidays of a year (spec 12) | 6 |
| Historial | Send history (read-only): every email attempt, with its result and, when it failed, the cause in Spanish (spec 11) | 4 |
| Importar | Spreadsheet import | 5 |
| Ajustes | Recipient email, one field (spec 09) | 3 |

Home after login (`/`) redirects to **Cumpleaños** (`/birthdays`), the first link of the menu ([spec 08](../specs/08-birthdays-screen.md)). The current week opens by default.

## 3. Common patterns
| Pattern | Rule |
|---|---|
| Lists | Table with search box and filters above it: search by name in `?q=`; status filter Activas / Inactivas / Todas in `?status=`, default Activas; server-side pagination of 25 rows with Anterior / Siguiente and "Página N de M" (`?page=`); on phones, one stacked card per row instead of a table; row actions in a menu at the end of the row; a list with images shows a small thumbnail first; every list uses the same shared controls (search, filter, pagination); a list can add its own filters (for example birth month and companies on clients) in the same URL |
| Lists by period (Cumpleaños) | The whole period in one list, with no pages: a page break could hide a birthday. The Day, Week and Month views and the Anterior / Hoy / Siguiente links keep the company filter. A row with one action shows it as a direct link ("Ver felicitación"), not in a menu |
| Lists by year (Feriados) | One year per screen, with the Anterior / Siguiente links around the year and no pages. The year is in `?year=`; an invalid value shows the current year ([spec 12](../specs/12-holidays.md)) |
| Notice | A line at the top of Cumpleaños and Feriados when the official holidays of a year are missing, with a link to that year in Feriados. It disappears when the year is loaded ([spec 12](../specs/12-holidays.md)) |
| Holiday name | On a day of the Cumpleaños list that is a holiday, its name shows as "Feriado: <name>" next to the day heading. It wraps on a phone ([spec 12](../specs/12-holidays.md)) |
| Forms | One column; required fields marked; validation with Zod on the server and shown next to each field; Save / Cancel buttons at the bottom; an empty optional text field is stored as nothing (`null`), never as an empty string |
| File upload | The rules (format, size, dimensions) are written under the field. The browser checks type and size before sending; the server repeats the checks and also reads the dimensions. After an error the typed values and the chosen file are kept. On an edit form the current file is shown, and a new one is optional |
| Replace | When a new or reactivated template would deactivate the active one of the same company and audience, a dialog names that template and asks to confirm. Cancelar keeps the form as it is ([BR-14](business-rules.md#br-14-one-active-template-per-company-and-audience)) |
| Delete / deactivate | Deactivating asks for a confirmation dialog that names the item; it is blocked with an explanation when [BR-12](business-rules.md#br-12-company-deactivation) applies. Reactivating asks for no confirmation. **Eliminar** (permanent) comes last in the row menu, after a separator, in the destructive style. Its dialog names the item and says it cannot be undone; on an active row it suggests Desactivar. A company with clients or templates shows how many of each will be deleted and requires its exact name to be typed |
| Live preview | A form that changes an image shows the preview next to its fields (the Textos page, [spec 07](../specs/07-greeting-images.md)). The preview comes from the same server code as the real image, is requested 400 ms after the last change, and an older answer never replaces a newer one. Values that fail validation show their error and make no request. |
| Repeated send | A birthday that was already sent asks for confirmation before the next send: the dialog gives the date and time of the last send and its recipient. Cancelar sends nothing, and the greeting page keeps its state. The button text changes to "Volver a enviar" ([spec 09](../specs/09-manual-send.md)). |
| Send result | A row of a send history shows the badge **Enviado** or **Fallido**. A failed row shows its cause in Spanish below the badge, never the error text from Resend; the original error stays in the database ([spec 11](../specs/11-send-history.md)). |
| Feedback | Toast for success; inline message for errors the user can fix |
| Empty state | Short text plus the main action (e.g. "No hay clientes. Agregar cliente") |
| Loading | Skeletons in lists; disabled button with spinner on submit |
| Errors | Friendly message in Spanish, with no technical detail; details go to the server logs |
| Status badges | Active / Inactive; Sent / Failed; Official / Company; on the Cumpleaños list, Enviada / Envío fallido next to the warning badges ([spec 09](../specs/09-manual-send.md)) |

## 4. Formats
| Item | Format | Example |
|---|---|---|
| Dates in the UI | `d 'de' MMMM` or `dd/MM/yyyy` (es-MX) | 9 de diciembre · 09/12/2026 |
| Birthday without age | day and month only | 9 de diciembre |
| Times | 24 h, Mexico time | 08:00 |
| Names | As entered; never changed automatically | — |

## 5. Screen detail
Each stage spec describes its screens: fields, filters, states (empty, loading, error) and actions. This document is updated when a spec introduces a new pattern.
