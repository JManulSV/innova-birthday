/**
 * Search form for the client and internal company lists. It is a plain GET form:
 * submitting reloads the list at `basePath` with `?q=`, keeps the current status
 * filter and goes back to page 1 (it has no `page` field).
 */
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { StatusFilter } from "@/lib/list-params";

/**
 * Renders the search field and its "Buscar" button.
 *
 * @param props.basePath - The list path the form submits to, e.g. `/internal-companies`.
 * @param props.q - The current search term, shown in the field.
 * @param props.status - The current status filter, kept when searching.
 */
export function SearchBox({
  basePath,
  q,
  status,
}: {
  basePath: string;
  q: string;
  status: StatusFilter;
}) {
  return (
    <form action={basePath} method="get" role="search" className="flex gap-2">
      <input type="hidden" name="status" value={status} />
      <Input
        name="q"
        defaultValue={q}
        placeholder="Buscar por nombre"
        aria-label="Buscar por nombre"
        className="max-w-sm"
      />
      <Button type="submit" variant="outline">
        Buscar
      </Button>
    </form>
  );
}
