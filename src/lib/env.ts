/**
 * Environment variables, validated with Zod when the app starts.
 * This is the only module that reads `process.env`; everything else imports `env`.
 */
import { z } from "zod";

/** Expected environment variables. Public ones are safe in the browser bundle. */
const envSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  /** Server only: writes the email log. Never prefix it with NEXT_PUBLIC_. */
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  /** Base of the links in the emails, for example http://localhost:3000. */
  APP_URL: z.url(),
  /** Optional: without it, or when empty, sending is not configured (SPEC 09). */
  RESEND_API_KEY: z
    .string()
    .optional()
    .transform((value) => value || undefined),
  /**
   * Optional: authorizes the scheduled task. Without it, or when empty, the
   * task answers 401 to everyone (SPEC 10).
   */
  CRON_SECRET: z
    .string()
    .optional()
    .transform((value) => value || undefined)
    .pipe(z.string().min(16).optional()),
  /** Set by Next.js: "development" with `next dev`, "production" in a build. */
  NODE_ENV: z.string().optional(),
  /** Optional, development only: hosts that may open the dev server, comma-separated. */
  DEV_ORIGIN: z.string().optional(),
});

/** Validated environment variables. */
export type Env = z.infer<typeof envSchema>;

/**
 * Parses the environment and fails fast with the names of the invalid variables.
 *
 * @returns The validated variables.
 * @throws Error naming each missing or invalid variable.
 */
function parseEnv(): Env {
  // Each variable is read by its full name: Next.js only inlines
  // `NEXT_PUBLIC_*` values into the browser bundle when written this way.
  const result = envSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    APP_URL: process.env.APP_URL,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    CRON_SECRET: process.env.CRON_SECRET,
    NODE_ENV: process.env.NODE_ENV,
    DEV_ORIGIN: process.env.DEV_ORIGIN,
  });
  if (result.success) return result.data;

  const problems = result.error.issues
    .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
    .join("\n");
  throw new Error(
    `Invalid environment variables (see .env.example):\n${problems}`,
  );
}

/** Validated environment variables for the whole app. */
export const env: Env = parseEnv();
