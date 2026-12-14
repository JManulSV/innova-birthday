/**
 * Filters of the clients list: birth month, internal company and client
 * company. A plain GET form, so it works without JavaScript. It keeps the
 * search term and the status and goes back to page 1.
 */
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NO_CLIENT_COMPANY, type CompanyOption } from "@/lib/db/clients";
import type { StatusFilter } from "@/lib/list-params";

/** Month names in Spanish, January first. */
const MONTHS = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

/** Same look as the text fields, for a native select. */
const SELECT_CLASS =
  "h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * Renders the three filters and the "Filtrar" button.
 *
 * @param props.q - The current search term, kept as a hidden field.
 * @param props.status - The current status filter, kept as a hidden field.
 * @param props.month - The selected birth month (1 to 12), or undefined for all.
 * @param props.internalCompany - The selected internal company id, or undefined.
 * @param props.clientCompany - The selected client company id, `NO_CLIENT_COMPANY`, or undefined.
 * @param props.companies - Active companies to offer in the two company selectors.
 */
export function ClientFilters({
  q,
  status,
  month,
  internalCompany,
  clientCompany,
  companies,
}: {
  q: string;
  status: StatusFilter;
  month: number | undefined;
  internalCompany: string | undefined;
  clientCompany: string | undefined;
  companies: { internal: CompanyOption[]; client: CompanyOption[] };
}) {
  return (
    <form
      action="/clients"
      method="get"
      aria-label="Filtros"
      className="flex flex-wrap items-end gap-3"
    >
      {q && <input type="hidden" name="q" value={q} />}
      <input type="hidden" name="status" value={status} />

      <div className="flex flex-col gap-1">
        <Label htmlFor="filter-month">Mes de nacimiento</Label>
        <select
          id="filter-month"
          name="month"
          defaultValue={month ? String(month) : ""}
          className={SELECT_CLASS}
        >
          <option value="">Todos los meses</option>
          {MONTHS.map((name, index) => (
            <option key={name} value={index + 1}>
              {name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor="filter-internal-company">Empresa interna</Label>
        <select
          id="filter-internal-company"
          name="internalCompany"
          defaultValue={internalCompany ?? ""}
          className={SELECT_CLASS}
        >
          <option value="">Todas las empresas</option>
          {companies.internal.map((company) => (
            <option key={company.id} value={company.id}>
              {company.name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor="filter-client-company">Empresa cliente</Label>
        <select
          id="filter-client-company"
          name="clientCompany"
          defaultValue={clientCompany ?? ""}
          className={SELECT_CLASS}
        >
          <option value="">Todas las empresas</option>
          <option value={NO_CLIENT_COMPANY}>Sin empresa cliente</option>
          {companies.client.map((company) => (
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
