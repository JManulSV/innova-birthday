/**
 * Internal company filter of the Cumpleaños screen. A plain GET form, so it
 * works without JavaScript. It keeps the view and the date, so the period does
 * not change when the company does.
 *
 * @see SPEC 08, "Screen" and "Interface text"
 */
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { CompanyOption } from "@/lib/db/clients";
import type { BirthdayView } from "@/lib/domain/birthday-period";

/** Same look as the text fields, for a native select. */
const SELECT_CLASS =
  "h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * Renders the company selector and the "Filtrar" button.
 *
 * @param props.view - The current view, kept as a hidden field.
 * @param props.date - The current date, kept as a hidden field.
 * @param props.internalCompany - The selected company id, or undefined for all.
 * @param props.companies - Active internal companies to offer.
 */
export function BirthdayFilter({
  view,
  date,
  internalCompany,
  companies,
}: {
  view: BirthdayView;
  date: string;
  internalCompany: string | undefined;
  companies: CompanyOption[];
}) {
  return (
    <form
      action="/birthdays"
      method="get"
      aria-label="Filtros"
      className="flex flex-wrap items-end gap-3"
    >
      <input type="hidden" name="view" value={view} />
      <input type="hidden" name="date" value={date} />

      <div className="flex flex-col gap-1">
        <Label htmlFor="filter-internal-company">Empresa interna</Label>
        <select
          id="filter-internal-company"
          name="internalCompany"
          defaultValue={internalCompany ?? ""}
          className={SELECT_CLASS}
        >
          <option value="">Todas las empresas</option>
          {companies.map((company) => (
            <option key={company.id} value={company.id}>
              {company.name}
            </option>
          ))}
        </select>
      </div>

      <Button type="submit" variant="outline">
        Filtrar
      </Button>
    </form>
  );
}
