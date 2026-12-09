[English](../coding-guidelines.md) · **Español**

# InnovaBirthday: Guía de código (v0.1)

> Traducción de `coding-guidelines.md` v0.1. Si difieren, manda la versión en inglés.

Cómo se escribe y se explica el código en este proyecto. Aplica a cada paso de `/spec-impl`. El stack y la estructura de carpetas salen de [architecture.md](architecture.md); este documento dice cómo escribir el código dentro de ella.

**Regla de oro:** el código más simple que una persona nueva pueda leer de arriba abajo y entender. En caso de duda, elegir la opción más clara sobre la ingeniosa o la "preparada para el futuro".

## 1. Reporte de cada paso
Después de cada paso de implementación, explicarlo brevemente en el idioma de la conversación, con este formato:

```markdown
### Paso N: <título del paso en la spec>

**Creados**
- `src/lib/domain/business-days.ts`: decide si una fecha es día hábil (BR-01).

**Modificados**
- `src/app/(app)/layout.tsx`: agrega al menú lateral el enlace a "Clientes".

**Por qué:** una o dos frases que relacionan el cambio con la spec (paso, criterio de aceptación o BR).

**Cómo comprobarlo:** `npm test -- business-days`, o abrir `/clients` y crear uno.
```

- Una línea por archivo. Decir qué hace, no cómo.
- Listar los archivos borrados en **Eliminados** cuando los haya.
- Sin volcar código en el reporte; el diff muestra el código.
- Mencionar cualquier decisión que la spec no cubría y preguntar antes de seguir.

## 2. Reglas de simplicidad
- **YAGNI:** construir solo lo que necesita la spec actual. Sin parámetros, opciones o capas "por si acaso".
- **Regla de tres:** duplicar una vez; extraer una función compartida solo cuando aparece la tercera copia.
- **Pequeño y plano:** cada función hace una cosa; preferir retornos tempranos a `if` anidados. Como guía: funciones de menos de ~40 líneas, archivos de menos de ~200.
- **Nombres claros en lugar de comentarios:** `getBirthdaysForDates(dates)` no necesita explicación; `process(d)` sí.
- **Sin abstracciones especulativas:** sin patrón repositorio, contenedores de inyección de dependencias, clases base genéricas, buses de eventos ni frameworks propios.
- **Sin librerías extra** salvo que la spec las indique. Sin librería de estado global: los datos del servidor vienen de Server Components; el estado local de la UI usa `useState`.
- **Sin optimización prematura:** sin `useMemo` ni `useCallback` sin una razón medida.
- **Sin archivos barril** (`index.ts` que reexporta). Importar desde el archivo real.

## 3. Next.js (App Router)
| Tema | Regla |
|---|---|
| Componentes | Server Components por defecto. Agregar `'use client'` solo para interactividad (estado, eventos, APIs del navegador), y mantener los componentes de cliente pequeños y en las hojas del árbol |
| Leer datos | En Server Components, mediante funciones de `src/lib/db/` (sin consultas dentro de los componentes) |
| Escribir datos | Server Actions en un archivo `actions.ts` junto a la ruta que las usa |
| Server Actions | Son endpoints públicos: siempre revisar la sesión, validar la entrada con Zod, devolver un resultado tipado y llamar a `revalidatePath` cuando cambian datos |
| Route Handlers | Solo para llamadas externas: el cron (`/api/cron/daily`) y la generación de imágenes |
| Middleware | Solo refresca la sesión de Supabase y redirige a `/login`. La autorización se vuelve a revisar en las funciones de datos y en las acciones |
| Código solo de servidor | Los módulos con secretos o con la clave de servicio importan `server-only` para que nunca lleguen al navegador |
| Entorno | Leer variables solo mediante `src/lib/env.ts` (validado con Zod); nunca `process.env` en otro lugar |
| Estados de ruta | Usar `loading.tsx`, `error.tsx` y `not-found.tsx` en lugar de estados hechos a mano en cada página |
| Componentes de una sola ruta | Junto a ella, en una carpeta privada: `src/app/(app)/clients/_components/` |
| Componentes compartidos | `src/components/` (shadcn/ui en `src/components/ui/`, sin editarlos salvo estilos) |
| Rutas | Rutas en inglés (`/clients`, `/birthdays`, `/settings`); las etiquetas del menú van en español |

### Forma de una Server Action
```ts
'use server';

/**
 * Creates a client from the "Nuevo cliente" form.
 *
 * @param input - Raw form values.
 * @returns The new client id, or a user-facing error in Spanish.
 */
export async function createClient(input: unknown): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  const parsed = clientSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Revisa los campos marcados.' };

  const id = await insertClient(parsed.data, user.id);
  revalidatePath('/clients');
  return { ok: true, data: { id } };
}
```

## 4. TypeScript
- Modo `strict` activado. Sin `any`; usar `unknown` y acotarlo.
- Derivar los tipos de su fuente: `z.infer<typeof schema>` para formularios, tipos generados de Supabase (`supabase gen types`) para tablas. No escribir esos tipos a mano.
- `type` para formas de objetos; uniones de cadenas en lugar de `enum` (`type Gender = 'female' | 'male' | 'unspecified'`).
- Exportaciones con nombre, salvo donde Next.js exige exportación por defecto (`page.tsx`, `layout.tsx`, etc.).
- Tipo de retorno explícito en las funciones exportadas.

## 5. Nombres
| Tipo | Estilo | Ejemplo |
|---|---|---|
| Archivos y carpetas | kebab-case | `business-days.ts`, `client-form.tsx` |
| Componentes de React | PascalCase | `ClientForm` |
| Funciones y variables | camelCase; las funciones empiezan con un verbo | `getCoveredDates`, `sendDailyGreeting` |
| Booleanos | prefijo `is`/`has`/`can` | `isBusinessDay`, `hasTemplate` |
| Constantes | UPPER_SNAKE_CASE solo para valores fijos | `MEXICO_TIME_ZONE` |
| Esquemas Zod | camelCase + `Schema` | `clientSchema` |
| Base de datos | snake_case, como en [database.md](database.md) | `internal_company_id` |

Usar los términos en inglés de [glossary.md](../glossary.md) para los nombres del dominio.

## 6. Errores
- **Fallos esperados** (validación, "sin plantilla", envío duplicado) se devuelven como valores: `{ ok: false, error }`. Son parte del flujo normal.
- **Fallos inesperados** (base de datos caída, un bug) se lanzan; `error.tsx` muestra un mensaje amable y el servidor registra el detalle.
- Los mensajes para el usuario van en español y sin detalle técnico. Los mensajes de log van en inglés e incluyen contexto (ids, fechas), nunca datos personales más allá del id del cliente.
- Nunca ocultar un error con un `catch` vacío.

## 7. Comentarios de documentación (TSDoc)
Los comentarios van en inglés y siguen [TSDoc](https://tsdoc.org/) (`/** ... */`), para que el editor los muestre al pasar el cursor.

**Obligatorios en:**
- Cada módulo: un comentario corto al inicio que diga para qué es el archivo.
- Cada función, componente, Server Action, Route Handler, tipo y esquema Zod que se exporte.

**Etiquetas:**
| Etiqueta | Cuándo |
|---|---|
| `@param name - description` | Cada parámetro cuyo significado no es evidente por su nombre y tipo |
| `@returns` | Qué devuelve, incluida la forma del fallo |
| `@throws` | Solo cuando la función lanza un error a propósito |
| `@example` | Funciones del dominio con resultados no evidentes |
| `@see` | La regla de negocio o spec que implementa (`@see BR-03`) |

**Ejemplo:**
```ts
/**
 * Business-day and coverage logic for the daily greeting.
 * Pure functions: no I/O, dates as YYYY-MM-DD strings in Mexico time.
 */

/**
 * Returns the dates covered by the daily run of `today`: today plus every
 * following non-business day, up to the next business day.
 *
 * @param today - Run date (YYYY-MM-DD, Mexico time).
 * @param holidays - Holiday dates from the calendar.
 * @returns Covered dates in order, or an empty list if `today` is not a business day.
 * @example
 * getCoveredDates('2026-12-11', []) // ['2026-12-11', '2026-12-12', '2026-12-13']
 * @see BR-03
 */
export function getCoveredDates(today: string, holidays: ReadonlySet<string>): string[] {
  // ...
}
```

**Los comentarios dentro del código** explican el *porqué*, nunca el *qué*. Se escriben solo cuando la razón no se ve en el código (una regla de negocio, un rodeo, un límite de una librería). El código comentado se borra, no se guarda.

## 8. Pruebas
- Vitest para todo lo de `src/lib/domain/`, escrito en el mismo paso que el código.
- Archivos de prueba junto al código: `business-days.ts` → `business-days.test.ts`.
- Los nombres de las pruebas describen el comportamiento: `it('covers Saturday and Sunday on Friday')`.
- Las tablas de ejemplos de [business-rules.md](business-rules.md) son los casos mínimos de prueba; usar `it.each` con ellas.
- Sin datos reales de clientes en pruebas ni fixtures.

## 9. Formato y revisiones
- Prettier para el formato y ESLint con la configuración de Next.js; ambos se corren antes de dar por terminado un paso (se configuran en la spec de la Etapa 0).
- Imports ordenados: paquetes externos, luego alias `@/`, luego rutas relativas.
- Usar el alias `@/` para `src/`; imports relativos solo dentro de la misma carpeta.
