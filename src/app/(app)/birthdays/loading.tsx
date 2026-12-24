/**
 * Loading state of the Cumpleaños list: skeletons in the shape of the header
 * and the day blocks, shown while the period's data loads.
 */
import { Skeleton } from "@/components/ui/skeleton";

/** Renders the Cumpleaños skeleton. */
export default function BirthdaysLoading() {
  return (
    <div
      className="flex flex-col gap-6"
      aria-busy="true"
      aria-label="Cargando cumpleaños"
    >
      <Skeleton className="h-8 w-40" />
      {Array.from({ length: 2 }, (_, index) => (
        <div key={index} className="flex flex-col gap-3 rounded-lg border p-4">
          <Skeleton className="h-6 w-56" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ))}
    </div>
  );
}
