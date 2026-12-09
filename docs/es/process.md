[English](../process.md) · **Español**

# InnovaBirthday: Proceso de desarrollo (v0.4)

> Traducción de `process.md` v0.4. Si difieren, manda la versión en inglés.

Cómo se pasa de una idea a código en este proyecto.

**Cambios v0.4:** se agrega [coding-guidelines.md](coding-guidelines.md) al mapa de documentos.

**Cambios v0.3:** las copias en español de los documentos pasan a `docs/es/` (mismos nombres de archivo), igual que `specs/es/`.

**Cambios v0.2:** en inglés con copia en español; los documentos spec/plan/tareas por etapa se reemplazan por una spec por funcionalidad en `specs/`, escrita con `/spec` e implementada con `/spec-impl` (skills de `Klerith/fernando-skills`).

## 1. Documentos y de qué es dueño cada uno
Cada tema tiene un documento fuente; los demás lo enlazan en lugar de repetirlo.

| Documento | Es dueño de | Cambia cuando |
|---|---|---|
| [product-spec.md](product-spec.md) | Alcance, etapas, decisiones globales, preguntas abiertas | Cambia el alcance |
| [roadmap.md](roadmap.md) | Orden de construcción, etapa → specs, estado, hitos | Una spec cambia de estado |
| [architecture.md](architecture.md) | Stack, estructura, reglas transversales, cron, riesgos | Decisiones técnicas |
| [database.md](database.md) | Esquema objetivo, índices, RLS, migraciones | Una spec cambia el esquema |
| [business-rules.md](business-rules.md) | Reglas del dominio `BR-xx` con ejemplos | Se agrega o cambia una regla |
| [emails.md](emails.md) | Cada correo: disparador, contenido, idempotencia | Una spec define o cambia un correo |
| [ui-ux.md](ui-ux.md) | Principios de UI, navegación, patrones | Una spec agrega una pantalla o un patrón |
| [glossary.md](../glossary.md) | Términos español ↔ inglés ↔ código | Aparece un término nuevo |
| [coding-guidelines.md](coding-guidelines.md) | Estilo de código, reglas de Next.js, comentarios TSDoc, formato del reporte por paso | El equipo cambia una regla de código |
| [implementation-guidelines.md](../implementation-guidelines.md) | Lista que la IA aplica en cada `/spec` y `/spec-impl` | El equipo agrega una regla |
| `specs/NN-slug.md` | Una funcionalidad: alcance, datos, pasos, criterios de aceptación, decisiones | Mientras está en Draft; después de Approved, solo con un cambio explícito |

Si dos documentos se contradicen: spec del producto > arquitectura, base de datos, reglas de negocio, correos, ui-ux > specs > código. El código nunca decide el alcance.

## 2. Flujo por funcionalidad
1. **Elegir** la siguiente spec en [roadmap.md](roadmap.md) y responder sus preguntas abiertas que bloquean.
2. **Escribir** la spec con `/spec <descripción en una frase>`. La skill hace preguntas en bloques y luego guarda `specs/NN-slug.md` con estado `Draft`.
3. **Revisar** la spec. Cambiar el estado a `In review` mientras otros la leen.
4. **Aprobar:** una persona (nunca la IA) cambia el estado a `Approved`.
5. **Traducir:** escribir la copia en español en `specs/es/NN-slug.md`.
6. **Implementar** con `/spec-impl NN`: revisa que la spec esté en `Approved`, crea la rama `spec-NN-slug` e implementa el plan paso a paso, con pausas para revisar el diff.
7. **Verificar** cada criterio de aceptación, primero en el despliegue de preview y después en producción.
8. **Cerrar:** estado `Implemented`; actualizar el roadmap, los documentos globales y sus copias en español.

Si durante la implementación aparece una ambigüedad o un cambio necesario, se para: el cambio va primero a la spec (y a los documentos globales) y después al código.

Configuración del flujo en `specs/.spec-config.yml` (lo crea el primer `/spec`): `AutoCreateBranch: true`, `AutoCommitSteps: false`.

## 3. Idiomas
- **El inglés es la versión principal.** Si la versión en inglés y la española difieren, manda la inglesa.
- Las copias en español van en una carpeta `es/` con el mismo nombre de archivo: `docs/name.md` → `docs/es/name.md`, `specs/NN-slug.md` → `specs/es/NN-slug.md`. Cada archivo tiene un enlace de idioma en la primera línea. Excepción: `README.es.md` se queda en la raíz del repositorio.
- Las copias de las specs se escriben cuando la spec pasa a `Approved` y se actualizan si la spec cambia. Tenerlas en `specs/es/` también evita que las skills vean dos archivos con el mismo número.
- Inglés y español se actualizan en el mismo cambio; un cambio a un documento en inglés sin su copia en español está incompleto.
- La copia en español lleva la misma versión e indica qué versión traduce.
- Excepciones sin copia en español: `CLAUDE.md`, [implementation-guidelines.md](../implementation-guidelines.md) (instrucciones para la IA) y [glossary.md](../glossary.md) (ya es bilingüe).
- **Interfaz:** español. **Identificadores de código, mensajes de commit y PRs:** inglés.

## 4. Versiones
- Cada documento global lleva versión en el título (`v0.7`). Un cambio de contenido sube la versión menor y agrega una línea **Cambios vX** al inicio.
- Las correcciones de redacción no suben versión.
- Las specs no llevan versión: su estado y el historial de git las siguen.

## 5. Git y despliegue
- `main` siempre se puede desplegar; Vercel despliega producción desde `main`.
- Una rama por spec: `spec-NN-slug` (la crea `/spec-impl`). Los cambios solo de documentación usan `docs/<tema>`.
- Mensajes de commit: `type(scope): description` (`feat`, `fix`, `docs`, `test`, `refactor`, `chore`), o `spec-NN-step-MM` si `AutoCommitSteps` está activado.
- Cada rama se integra con un pull request con su preview de Vercel; el PR nombra la spec (`SPEC 03`).
- No se integra nada con pruebas fallando o con la build rota.

## 6. Entornos y base de datos
| Entorno | Uso | Base de datos |
|---|---|---|
| Local | Desarrollo | Supabase local (CLI) |
| Preview | Revisión de cada PR | Proyecto Supabase de pruebas |
| Producción | Uso real | Proyecto Supabase de producción |

- El esquema cambia solo con migraciones versionadas en `supabase/migrations/`.
- Datos de prueba en `supabase/seed.sql`, nunca datos reales de clientes.
- Secretos solo en variables de entorno (Vercel y `.env.local`, que no se sube al repositorio); `.env.example` lista las variables necesarias.

## 7. Convenciones
- **Fechas:** cadenas `YYYY-MM-DD` en hora de México en toda la lógica de negocio ([architecture.md](architecture.md#4-reglas-transversales)).
- **Lógica del dominio** en módulos puros (`src/lib/domain/`) con pruebas Vitest; los ejemplos de [business-rules.md](business-rules.md) se vuelven casos de prueba.
- **IDs de reglas:** `BR-xx` para las reglas de negocio; las specs las citan.
