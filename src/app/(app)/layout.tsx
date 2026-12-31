/**
 * Protected layout for every signed-in page: a side menu on desktop that
 * becomes a collapsible top bar on mobile, with the user's email and
 * "Cerrar sesión". Checks the session itself instead of trusting the interceptor.
 */
import { Menu } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";

import { signOut } from "./actions";

/** Section links of the side menu, in display order. */
const SECTIONS = [
  { href: "/birthdays", label: "Cumpleaños" },
  { href: "/internal-companies", label: "Empresas internas" },
  { href: "/client-companies", label: "Empresas cliente" },
  { href: "/clients", label: "Clientes" },
  { href: "/templates", label: "Plantillas" },
  { href: "/holidays", label: "Feriados" },
  { href: "/history", label: "Historial" },
  { href: "/settings", label: "Ajustes" },
];

/**
 * Wraps protected pages with the menu.
 *
 * @param props - The page to render as `children`.
 */
export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const email = user.email ?? "";

  return (
    <div className="flex flex-1 flex-col md:flex-row">
      <aside className="border-b bg-sidebar text-sidebar-foreground md:w-64 md:border-r md:border-b-0">
        {/* Mobile: native <details> gives a collapsible top bar with no JavaScript. */}
        <details className="md:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between p-4 font-semibold">
            InnovaBirthday
            <Menu className="size-5" aria-label="Abrir menú" />
          </summary>
          <SectionNav />
          <UserSection email={email} />
        </details>

        <div className="hidden h-full flex-col md:flex">
          <p className="p-4 font-semibold">InnovaBirthday</p>
          <SectionNav />
          <UserSection email={email} />
        </div>
      </aside>

      <main className="flex-1 p-6">{children}</main>
    </div>
  );
}

/** The section links of the side menu (used on desktop and on mobile). */
function SectionNav() {
  return (
    <nav className="flex flex-1 flex-col gap-1 p-2" aria-label="Menú principal">
      {SECTIONS.map((section) => (
        <Link
          key={section.href}
          href={section.href}
          className="rounded-md px-3 py-2 text-sm hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        >
          {section.label}
        </Link>
      ))}
    </nav>
  );
}

/** The signed-in user's email and the "Cerrar sesión" button. */
function UserSection({ email }: { email: string }) {
  return (
    <div className="flex flex-col gap-2 border-t p-4">
      <p className="truncate text-sm text-muted-foreground">{email}</p>
      <form action={signOut}>
        <Button type="submit" variant="outline" className="w-full">
          Cerrar sesión
        </Button>
      </form>
    </div>
  );
}
