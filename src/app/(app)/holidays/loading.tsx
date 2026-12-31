/**
 * Loading state of Feriados: skeletons in the shape of the header, the year
 * links and the rows, shown while the year's holidays load.
 */
import { Skeleton } from "@/components/ui/skeleton";

/** Renders the Feriados skeleton. */
export default function HolidaysLoading() {
  return (
    <div
      className="flex flex-col gap-6"
      aria-busy="true"
      aria-label="Cargando feriados"
    >
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-9 w-64" />
      <div className="flex flex-col gap-2">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-12 w-full" />
        ))}
      </div>
    </div>
  );
}
