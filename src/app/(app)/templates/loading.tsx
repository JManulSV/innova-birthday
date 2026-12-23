/**
 * Loading state of the templates list: skeletons in the shape of the header,
 * filters and rows, shown while the page's data loads.
 *
 * @see SPEC 06, "Resulting structure"
 */
import { Skeleton } from "@/components/ui/skeleton";

/** Renders the templates list skeleton. */
export default function TemplatesLoading() {
  return (
    <div
      className="flex flex-col gap-6"
      aria-busy="true"
      aria-label="Cargando plantillas"
    >
      <Skeleton className="h-8 w-40" />
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-full max-w-sm" />
        <Skeleton className="h-8 w-64" />
      </div>
      <div className="flex flex-col gap-2">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-14 w-full" />
        ))}
      </div>
    </div>
  );
}
