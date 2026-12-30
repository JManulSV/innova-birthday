[English](README.md) · **Español**

# InnovaBirthday

Sistema interno para gestionar los cumpleaños de clientes, generar la imagen de felicitación y enviarla por correo al destinatario designado.

## Documentación
| Documento | Contenido |
|---|---|
| [docs/es/product-spec.md](docs/es/product-spec.md) | Alcance, etapas, decisiones y preguntas abiertas |
| [docs/es/roadmap.md](docs/es/roadmap.md) | Orden de construcción, specs por etapa, hitos |
| [docs/es/architecture.md](docs/es/architecture.md) | Stack, estructura, reglas transversales, automatización, riesgos |
| [docs/es/database.md](docs/es/database.md) | Modelo de datos, índices, RLS, migraciones |
| [docs/es/business-rules.md](docs/es/business-rules.md) | Reglas de negocio con ejemplos |
| [docs/es/emails.md](docs/es/emails.md) | Catálogo de correos |
| [docs/es/ui-ux.md](docs/es/ui-ux.md) | Principios de interfaz, navegación y patrones |
| [docs/glossary.md](docs/glossary.md) | Glosario español ↔ inglés ↔ código |
| [docs/es/coding-guidelines.md](docs/es/coding-guidelines.md) | Guía de código, comentarios TSDoc y formato del reporte por paso |
| [docs/es/process.md](docs/es/process.md) | Proceso de desarrollo (guiado por specs, git, entornos) |
| [docs/implementation-guidelines.md](docs/implementation-guidelines.md) | Lista que la IA aplica en cada spec e implementación (en inglés) |
| `specs/` | Una spec por funcionalidad (`/spec`, `/spec-impl`); copias en español en `specs/es/` |

La versión en inglés es la principal; si difieren, manda la inglesa.

## Configuración local
Requisitos: Node.js 24, npm y Docker.

1. Instala las dependencias: `npm install`.
2. Inicia Supabase local: `npm run db:start`. La primera vez descarga las imágenes de Docker; al terminar muestra las URLs y claves locales.
3. Crea `.env.local` a partir de `.env.example` (`cp .env.example .env.local`). Pon en `NEXT_PUBLIC_SUPABASE_ANON_KEY` el `ANON_KEY` que muestra `npm run db:start` (también lo muestra `npx supabase status`), y en `SUPABASE_SERVICE_ROLE_KEY` el `SERVICE_ROLE_KEY` de `npx supabase status`. `APP_URL` es `http://localhost:3000`. La app no arranca sin estas tres variables. `RESEND_API_KEY` es opcional: sin ella, los correos de felicitación todavía no se envían. `CRON_SECRET` también es opcional: consulta [Resúmenes programados](#resúmenes-programados).
4. Ejecuta la app: `npm run dev` y abre http://localhost:3000.
5. Inicia sesión con el usuario de prueba local: `admin@example.com` / `password123` (ficticio, lo crea `supabase/seed.sql`).

Para abrir la app desde otro equipo de tu red (no `localhost`), pon en `.env.local` la dirección de esta máquina en `DEV_ORIGIN`, por ejemplo `DEV_ORIGIN=192.168.1.20`, y reinicia `npm run dev`. Solo afecta el desarrollo.

Después de agregar o cambiar una migración en `supabase/migrations/`, ejecuta `npm run db:types` para regenerar el cliente tipado de Supabase (`src/lib/db/database.types.ts`).

Supabase Studio local está en http://127.0.0.1:54323. `npm run db:reset` reconstruye la base de datos local y el usuario de prueba; `npm run db:stop` la detiene. Todos los scripts están en [CLAUDE.md](CLAUDE.md#commands).

### Resúmenes programados
Una tarea diaria (`GET /api/cron/daily`) envía los resúmenes semanal y mensual ([spec 10](specs/es/10-summaries.md)). `CRON_SECRET` la autoriza: un texto aleatorio de al menos 16 caracteres, por ejemplo de `openssl rand -hex 32`. Sin ella la app funciona, pero la tarea responde 401 a todos.

- **En local:** ponla en `.env.local`, reinicia `npm run dev` y llama a la tarea con cualquier fecha. Envía correos reales si `RESEND_API_KEY` tiene valor. `?date=` solo funciona con `npm run dev`.
  ```bash
  curl -i -H "Authorization: Bearer <CRON_SECRET>" "http://localhost:3000/api/cron/daily?date=2026-12-28"
  ```
- **En Vercel:** agrégala a las variables de entorno del proyecto antes de desplegar. Después de agregarla o cambiarla, haz un despliegue nuevo: el que está en marcha conserva el valor anterior.

### Crear un usuario (prueba y producción)
El registro público está desactivado y la app no gestiona usuarios. Un administrador crea cada usuario en el panel de Supabase del proyecto (prueba o producción): **Authentication → Users → Add user → Create new user**, con el correo de la persona y una contraseña, y con **Auto Confirm User** marcado. Ahí mismo se restablecen las contraseñas.

## Estado
Etapa 0 (base y acceso) terminada: la [spec 01](specs/es/01-base-and-auth.md) está implementada y en producción (M1). Etapa 1 (catálogos y clientes) en curso: la [spec 02](specs/es/02-internal-companies.md) (empresas internas) está implementada. Siguiente: empresas de clientes (spec 03).
