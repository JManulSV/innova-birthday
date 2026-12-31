# InnovaBirthday: Glossary / Glosario

Single bilingual file. Documentation uses the English term, the interface uses the Spanish term and the code uses the identifier.

Archivo único bilingüe. La documentación usa el término en inglés, la interfaz el término en español y el código el identificador.

| Español | English | Code identifier | Definition |
|---|---|---|---|
| Empresa interna | Internal company | `internal_companies` | Our own company. Decides which greeting templates are used. |
| Empresa cliente | Client company | `client_companies` | Company a client belongs to. Several clients can share one. Optional. |
| Cliente | Client | `clients` | Person to greet. Belongs to exactly one internal company and optionally one client company. |
| Plantilla | Template | `templates` | Background image plus its text settings. Belongs to an internal company. |
| Textos | Texts | `templates.config` | Text settings of a template: font, size, color, uppercase, center and maximum width, for the client's name and for the birthday. Without saved texts the template makes no greetings ([BR-15](business-rules.md#br-15-greeting-texts)). |
| Audiencia | Audience | `audience` (`female`, `male`, `universal`) | Who a template is for. |
| Género | Gender | `gender` (`female`, `male`, `unspecified`) | Client gender, used to pick the template. |
| Mujer / Hombre / No especificado | Female / Male / Unspecified | `female` / `male` / `unspecified` | Gender and audience values. |
| Universal | Universal | `universal` | Template for any gender. |
| Destinatario | Recipient | `settings.notify_email` | Internal person who receives the emails and forwards them to the client. |
| Felicitación | Greeting | `greeting` | Generated image with the client's full name, the birthday day and month, and the year of the greeting: the year of the birthday when it is opened from the Cumpleaños screen ([spec 08](../specs/08-birthdays-screen.md)), otherwise the current year. |
| Felicitación diaria | Daily greeting | `email_type = 'daily'` | Automatic email with the greetings covered by one run. |
| Envío manual | Manual send | `email_type = 'manual'` | Greeting sent from its page with the "Enviar" button, to the recipient in Ajustes ([spec 09](../specs/09-manual-send.md)). |
| Reenvío | Repeated send | `email_log` | A send of a birthday that already has a successful send. It needs the user's confirmation ([BR-07](business-rules.md#br-07-no-double-send)). |
| Resumen mensual | Monthly summary | `email_type = 'monthly'` | Email on day 1 with the month's birthdays by week. |
| Resumen semanal | Weekly summary | `email_type = 'weekly'` | Email every Monday with the week's birthdays. |
| Día hábil | Business day | `isBusinessDay` | Monday to Friday that is not a holiday. |
| Feriado | Holiday | `holidays` | Non-working day in the holiday calendar. |
| Feriado oficial | Official holiday | `holiday_kind = 'official'` | Mexican official holiday, preloaded. |
| Feriado de la empresa | Company holiday | `holiday_kind = 'company'` | Day added by the administrator. |
| Cobertura | Coverage | `getCoveredDates` | Dates covered by one daily run ([BR-03](business-rules.md#br-03-daily-coverage)). |
| Fecha objetivo | Target date | `target_date` | Date a birthday falls on, in that date's own year ([BR-04](business-rules.md#br-04-birthday-target-date)). |
| Historial de envíos | Send history | `email_log` | Log of every send, successful or failed. |
| Ajustes | Settings | `settings` | Settings screen, with the recipient email (one row). |
| Importación | Import | `import` | Loading clients from .xlsx/.csv. |
| Borrado lógico | Soft delete | `active = false` | Deactivate instead of deleting. |
| Etapa | Stage | — | Block of the roadmap; built through one or more specs. |
| Spec | Spec | `specs/NN-slug.md` | Feature contract written with `/spec`. |
