[English](../roadmap.md) · **Español**

# InnovaBirthday: Roadmap (v0.20)

> Traducción de `roadmap.md` v0.20. Si difieren, manda la versión en inglés.

Deriva de [product-spec.md](product-spec.md) v0.14. Cada etapa se construye con una o más specs numeradas en `specs/` (se escriben con `/spec` y se implementan con `/spec-impl`, ver [process.md](process.md)). Los nombres de las specs son tentativos: `/spec` puede dividir una etapa si es muy grande. Las fechas están por definir.

**Cambios v0.20:** [`12-holidays`](../../specs/es/12-holidays.md) está `Implemented`: sus criterios de aceptación están verificados, salvo el CI del pull request y los que quedan abiertos en la spec. La Etapa 6 sigue `Parcialmente definida`; sigue `13-daily-greeting`.

**Cambios v0.19:** la Etapa 6 tiene su primera spec: [`12-holidays`](../../specs/es/12-holidays.md), que está `Approved` e implementada en su rama, a la espera de revisión. Agrega el calendario de feriados, la pantalla Feriados, la carga de los feriados oficiales, el aviso y el nombre del feriado en Cumpleaños. `13-daily-greeting` sigue; las reglas de día hábil y de cobertura que necesita ya están hechas. La etapa sigue `Parcialmente definida`.

**Cambios v0.18:** la Etapa 4 queda `Definida`. Sus dos specs son [`10-summaries`](../../specs/es/10-summaries.md), que está `Implemented`, y [`11-send-history`](../../specs/es/11-send-history.md), que está `Approved` e implementada en su rama, a la espera de revisión. La pantalla Historial es de solo lectura y no cambia nada en la base de datos.

**Cambios v0.17:** la Etapa 4 se divide en [`10-summaries`](../../specs/es/10-summaries.md) (los resúmenes semanal y mensual y la tarea programada diaria) y `11-send-history` (la pantalla Historial). `10-summaries` está `Implemented`: sus criterios de aceptación están verificados, salvo cuatro que quedan abiertos: el CI del pull request y las tres comprobaciones en producción (la programación activa, una ejecución a mano y un resumen que llega solo). Las specs previstas después suben un número: `12-holidays`, `13-daily-greeting` y `14-import`. El formato de los correos ya no bloquea la etapa.

**Cambios v0.16:** la Etapa 3 queda definida: [`09-manual-send`](../../specs/es/09-manual-send.md) cubre el envío desde la página de la felicitación y la pantalla de Ajustes, que pasa aquí desde la Etapa 4. La spec 09 está `Implemented`: sus diez pasos están construidos en su rama, y sus criterios de aceptación están verificados salvo el CI del pull request. La Etapa 4 conserva los resúmenes y el historial; su spec es `10-summaries-history`. El destinatario por defecto es `sol.qfg@innovacorp.mx`, y la cuenta de Resend se creará con esa dirección.

**Cambios v0.15:** `08-birthdays-screen` está `Implemented`. Sus criterios de aceptación están verificados, salvo tres que quedan abiertos: el CI del pull request, la insignia "Hoy" con la fecha de México cuando difiere de la del servidor, y el mensaje de mes vacío sin filtro de empresa (en los datos de prueba todos los meses tienen clientes activos).

**Cambios v0.14:** la Etapa 3 se divide en [`08-birthdays-screen`](../../specs/es/08-birthdays-screen.md) (la pantalla, sin correo) y `09-manual-send` (el envío). `08-birthdays-screen` está `Approved`: sus pasos están hechos en su rama y esperan revisión. Las specs planeadas después suben un número: `10-summaries-history-settings`, `11-holidays`, `12-daily-greeting` y `13-import`. La cuenta de Resend y la política de reenvíos bloquean solo `09-manual-send`.

**Cambios v0.13:** `07-greeting-images` está `Implemented`: sus criterios de aceptación están verificados, salvo el CI del pull request, `npm run db:reset`, la vista previa de Vercel con las cuatro fuentes, la revisión del TSDoC, el badge en las tarjetas del móvil y la comprobación de la petición al servicio de fuentes, que siguen abiertos.

**Cambios v0.12:** la Etapa 2 queda `Definida`. La [spec 07](../../specs/es/07-greeting-images.md) decide las fuentes y la colocación del texto, así que la fuente ya no bloquea la etapa. `06-templates` está `Implemented`; `07-greeting-images` está `Approved` y en implementación: los pasos 1 a 9 están hechos en su rama y esperan revisión.

**Cambios v0.11:** la Etapa 2 se divide en `06-templates` y `07-greeting-images`, y las specs previstas después de ella suben una posición (`08-manual-send` a `12-import`). La spec `06-templates` está `Approved` y en implementación: los pasos 1 a 9 están hechos en su rama y esperan revisión. La spec `04-clients` se marca `Implemented`, porque sus criterios de aceptación se verificaron.

**Cambios v0.10:** la spec `05-physical-deletion` está `Implemented`: sus criterios de aceptación se verificaron; el CI queda pendiente de un pull request.

**Cambios v0.9:** la spec `05-physical-deletion` entra en la Etapa 1 (borrado físico junto a la desactivación), y las specs previstas después de ella se renumeran una posición más. La spec `05` está `Approved` y en implementación: los pasos 1 a 7 están hechos en su rama y esperan revisión; se marcará `Implemented` cuando sus criterios de aceptación se verifiquen.

**Cambios v0.8:** la spec `04-clients` está `Approved` y en implementación: los pasos 1 a 11 están hechos en su rama y esperan revisión; se marcará `Implemented` cuando sus criterios de aceptación se verifiquen en CI y producción.

**Cambios v0.7:** la spec `03-client-companies` está `Implemented`.

**Cambios v0.6:** la spec `03-client-companies` está implementada en su rama y espera revisión antes de marcarse `Implemented`.

**Cambios v0.5:** la spec `02-internal-companies` está `Implemented`.

**Cambios v0.4:** la Etapa 1 se divide en `02-internal-companies`, `03-client-companies` y `04-clients`; los números de las specs previstas de las etapas siguientes suben en uno. La spec `02-internal-companies` está implementada y espera revisión antes de marcarse `Implemented`.

**Cambios v0.3:** la spec `01-base-and-auth` está `Implemented`; se alcanzó M1. El preview de Vercel se prueba por primera vez con el siguiente pull request.

**Cambios v0.2:** la spec de la Etapa 0, `01-base-and-auth`, está `Approved` y en implementación.

## Dependencias
```mermaid
flowchart LR
  S0[0 Base y acceso] --> S1[1 Catálogos y clientes]
  S1 --> S2[2 Plantillas e imágenes]
  S2 --> S3[3 Envío manual]
  S1 --> S4[4 Resúmenes e historial]
  S3 --> S4
  S3 --> S6[6 Felicitación diaria y feriados]
  S2 --> S6
  S1 --> S5[5 Importación de hoja de cálculo]
```
La Etapa 4 depende de la Etapa 3 por el envío de correos y el historial que reutiliza.

## Etapas
| Orden | Etapa | Estado de producto | Spec(s) previstas | Estado de la spec | Bloqueada por |
|---|---|---|---|---|---|
| 1 | 0. Base y acceso | Definida | [`01-base-and-auth`](../../specs/es/01-base-and-auth.md) | `Implemented` | — |
| 2 | 1. Catálogos y clientes | Definida | `02-internal-companies`, `03-client-companies`, `04-clients`, `05-physical-deletion` | `02`, `03`, `04`, `05`: `Implemented` | Etapa 0 |
| 3 | 2. Plantillas e imágenes | Definida | `06-templates`, `07-greeting-images` | `06`: `Implemented`; `07`: `Implemented` | — |
| 4 | 3. Envío manual y ajustes | Definida | `08-birthdays-screen`, `09-manual-send` | `08`: `Implemented`; `09`: `Implemented` | Cuenta de Resend (solo `09`) |
| 5 | 4. Resúmenes e historial | Definida | [`10-summaries`](../../specs/es/10-summaries.md), [`11-send-history`](../../specs/es/11-send-history.md) | `10`: `Implemented`; `11`: `Approved`, implementada en su rama, a la espera de revisión | — |
| 6 | 6. Felicitación diaria y feriados | Parcialmente definida | [`12-holidays`](../../specs/es/12-holidays.md), `13-daily-greeting` | `12`: `Implemented`; `13`: sin empezar | Política de recuperación (solo `13`) |
| 7 | 5. Importación de hoja de cálculo | Por detallar | `14-import` | Sin empezar | Excel real |

**Nota sobre el orden:** la importación va al final porque necesita el Excel real. Si cargar los clientes existentes es urgente, puede pasar justo después de la Etapa 1; nada más depende de ella.

Los estados de las specs siguen los de las skills: `Draft`, `In review`, `Approved`, `Implemented`, `Obsolete`.

## Hitos
| Hito | Se cumple cuando |
|---|---|
| M1: Acceso interno | Etapa 0 en producción: el login funciona y todas las rutas salvo `/login` están protegidas |
| M2: Clientes centralizados | Etapa 1 en producción (y Etapa 5 si se adelanta): los clientes están en el sistema en lugar del Excel |
| M3: Felicitación desde el sistema | Etapas 2 y 3 en producción: la imagen se genera y se envía por correo con un clic |
| M4: Planeación anticipada | Etapa 4 en producción: los resúmenes llegan los lunes y el día 1 |
| M5: Totalmente automático | Etapa 6 en producción: las felicitaciones llegan cada día hábil sin intervención |
| M6: MVP completo | Todas las etapas, incluida la importación, en producción |

Una etapa está terminada cuando todos los criterios de aceptación de sus specs se verificaron en producción y las specs están en `Implemented`.

## Antes de empezar
- Responder la pregunta transversal sobre número de clientes y usuarios (afecta los planes de Vercel y Resend).
- Crear la cuenta de Resend con `sol.qfg@innovacorp.mx`, el destinatario por defecto (antes de las verificaciones de la spec 09 en producción).
- Conseguir una muestra del Excel real (antes de la Etapa 5). El formato de los fondos ya está definido: Canva, 1700 × 1100 píxeles. Las fuentes las define la spec 07.

## Post-MVP
- Envío directo al cliente (correo y WhatsApp).
- Dominio propio de correo.
- Un correo por cliente en lugar de un correo diario, si se prefiere.
