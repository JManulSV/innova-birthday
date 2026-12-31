/**
 * "Cargar feriados oficiales": adds the official holidays of one year with no
 * dialog, because the list shows the result and each row can be deleted. The
 * page shows this button only while the year has none (SPEC 12).
 *
 * @see SPEC 12, "Load the official holidays"
 */
"use client";

import { Loader2 } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

import { loadOfficialHolidays } from "../actions";

/** Props of {@link LoadOfficialButton}. */
type Props = { year: number };

/**
 * The button that loads one year's official holidays. On success the page
 * refreshes from the action's revalidation and the button goes away.
 *
 * @param props.year - The year on screen.
 */
export function LoadOfficialButton({ year }: Props) {
  const [isPending, startTransition] = useTransition();

  /** Runs the load and shows its message or its error. */
  function load() {
    startTransition(async () => {
      const result = await loadOfficialHolidays(year);
      if (result.ok) toast.success(result.message);
      else toast.error(result.error);
    });
  }

  return (
    <Button
      variant="outline"
      onClick={load}
      disabled={isPending}
      className="w-fit"
    >
      {isPending && <Loader2 className="animate-spin" aria-hidden />}
      Cargar feriados oficiales
    </Button>
  );
}
