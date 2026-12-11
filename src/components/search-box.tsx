/**
 * Search form for the internal companies list. It is a plain GET form: submitting
 * reloads the list with `?q=`, keeps the current status filter and goes back
 * to page 1 (it has no `page` field).
 */
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { StatusFilter } from "@/lib/list-params";

/**
 * Renders the search field and its "Buscar" button.
 *
 * @param props.q - The current search term, shown in the field.
 * @param props.status - The current status filter, kept when searching.
 */
export function SearchBox({ q, status }: { q: string; status: StatusFilter }) {
  return (
    <form
      action="/internal-companies"
      method="get"
      role="search"
      className="flex gap-2"
    >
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
