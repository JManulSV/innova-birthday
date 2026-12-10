/**
 * Error boundary for every page: a friendly Spanish message instead of a crash.
 * Server errors are logged by Next.js on the server (matched by `digest`);
 * this component also logs the error in the browser console.
 */
"use client";

import { useEffect } from "react";

import { Button } from "@/components/ui/button";

/**
 * Shows a friendly message and a retry button.
 *
 * @param props - The thrown value and the `retry` function from Next.js.
 */
export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-lg font-semibold">Algo salió mal</h1>
      <p className="text-muted-foreground">
        Ocurrió un error inesperado. Intenta de nuevo en unos momentos.
      </p>
      <Button onClick={() => retry()}>Intentar de nuevo</Button>
    </main>
  );
}
