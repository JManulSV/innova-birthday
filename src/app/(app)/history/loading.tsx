/**
 * Loading state of Historial: skeletons in the shape of the header and the
 * rows, shown while the page's data loads.
 */
import { Skeleton } from "@/components/ui/skeleton";

/** Renders the Historial skeleton. */
export default function HistoryLoading() {
  return (
    <div
      className="flex flex-col gap-6"
      aria-busy="true"
      aria-label="Cargando historial"
    >
      <Skeleton className="h-8 w-40" />
      <div className="flex flex-col gap-2">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-12 w-full" />
        ))}
      </div>
    </div>
  );
}
