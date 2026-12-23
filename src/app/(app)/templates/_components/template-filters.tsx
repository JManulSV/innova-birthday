/**
 * Filters of the templates list: internal company and audience. A plain GET
 * form, so it works without JavaScript. It keeps the search term and the status
 * and goes back to page 1.
 *
 * @see SPEC 06, "On the list" and "Interface text"
 */
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { CompanyOption } from "@/lib/db/clients";
import {
  AUDIENCES,
  audienceLabel,
  type Audience,
} from "@/lib/domain/template-audience";
import type { StatusFilter } from "@/lib/list-params";

/** Same look as the text fields, for a native select. */
const SELECT_CLASS =
  "h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * Renders the two filters and the "Filtrar" button.
 *
 * @param props.q - The current search term, kept as a hidden field.
 * @param props.status - The current status filter, kept as a hidden field.
 * @param props.internalCompany - The selected internal company id, or undefined for all.
 * @param props.audience - The selected audience, or undefined for all.
 * @param props.companies - Active internal companies to offer in the selector.
 */
export function TemplateFilters({
  q,
  status,
  internalCompany,
  audience,
  companies,
}: {
  q: string;
  status: StatusFilter;
  internalCompany: string | undefined;
  audience: Audience | undefined;
  companies: CompanyOption[];
}) {
  return (
    <form
      action="/templates"
      method="get"
      aria-label="Filtros"
      className="flex flex-wrap items-end gap-3"
    >
      {q && <input type="hidden" name="q" value={q} />}
      <input type="hidden" name="status" value={status} />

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

      <div className="flex flex-col gap-1">
        <Label htmlFor="filter-audience">Audiencia</Label>
        <select
          id="filter-audience"
          name="audience"
          defaultValue={audience ?? ""}
          className={SELECT_CLASS}
        >
          <option value="">Todas las audiencias</option>
          {AUDIENCES.map((value) => (
            <option key={value} value={value}>
              {audienceLabel(value)}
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
