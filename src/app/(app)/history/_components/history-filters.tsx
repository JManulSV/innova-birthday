/**
 * Filters of Historial: result and email type. A plain GET form, so it works
 * without JavaScript. It keeps the search term and goes back to page 1.
 *
 * @see SPEC 11, "Screen"
 */
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

/** Same look as the text fields, for a native select. */
const SELECT_CLASS =
  "h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * Renders the result and type selectors and the "Filtrar" button.
 *
 * @param props.q - The current search term, kept as a hidden field.
 * @param props.result - The selected result, or undefined for all.
 * @param props.type - The selected email type, or undefined for all.
 */
export function HistoryFilters({
  q,
  result,
  type,
}: {
  q: string;
  result: "sent" | "failed" | undefined;
  type: "manual" | "weekly" | "monthly" | undefined;
}) {
  return (
    <form
      action="/history"
      method="get"
      aria-label="Filtros"
      className="flex flex-wrap items-end gap-3"
    >
      {q && <input type="hidden" name="q" value={q} />}

      <div className="flex flex-col gap-1">
        <Label htmlFor="filter-result">Resultado</Label>
        <select
          id="filter-result"
          name="result"
          defaultValue={result ?? ""}
          className={SELECT_CLASS}
        >
          <option value="">Todos</option>
          <option value="sent">Enviados</option>
          <option value="failed">Fallidos</option>
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor="filter-type">Tipo de correo</Label>
        <select
          id="filter-type"
          name="type"
          defaultValue={type ?? ""}
          className={SELECT_CLASS}
        >
          <option value="">Todos</option>
          <option value="manual">Felicitación manual</option>
          <option value="weekly">Resumen semanal</option>
          <option value="monthly">Resumen mensual</option>
        </select>
      </div>

      <Button type="submit" variant="outline">
        Filtrar
      </Button>
    </form>
  );
}
