/**
 * Protected layout for every signed-in page: a side menu on desktop that
 * becomes a collapsible top bar on mobile, with the user's email and
 * "Cerrar sesión". Checks the session itself instead of trusting the interceptor.
 */
import { Menu } from "lucide-react";

import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";

import { signOut } from "./actions";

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
          <UserSection email={email} />
        </details>

        <div className="hidden h-full flex-col md:flex">
          <p className="p-4 font-semibold">InnovaBirthday</p>
          {/* Section links are added here from Stage 1 on. */}
          <nav className="flex-1" aria-label="Menú principal" />
          <UserSection email={email} />
        </div>
      </aside>

      <main className="flex-1 p-6">{children}</main>
    </div>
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
