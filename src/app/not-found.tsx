/**
 * Page shown for unknown routes and `notFound()` calls.
 */
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";

/** Renders the Spanish "page not found" message with a link home. */
export default function NotFoundPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-lg font-semibold">Página no encontrada</h1>
      <p className="text-muted-foreground">
        La página que buscas no existe o se movió.
      </p>
      <Link href="/" className={buttonVariants()}>
        Ir al inicio
      </Link>
    </main>
  );
}
