/**
 * Loading state of the client companies list: skeletons in the shape of the
 * header, filters and rows, shown while the page's data loads.
 */
import { Skeleton } from "@/components/ui/skeleton";

/** Renders the list skeleton. */
export default function ClientCompaniesLoading() {
  return (
    <div
      className="flex flex-col gap-6"
      aria-busy="true"
      aria-label="Cargando empresas cliente"
    >
      <Skeleton className="h-8 w-56" />
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-full max-w-sm" />
        <Skeleton className="h-8 w-64" />
      </div>
      <div className="flex flex-col gap-2">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-12 w-full" />
        ))}
      </div>
    </div>
  );
}
