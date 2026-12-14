/**
 * Rows of the clients list: a table on desktop and stacked cards on phones.
 * Both show the same data: name, birth date, the two companies and the status.
 */
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { ClientRow } from "@/lib/db/clients";
import { formatBirthDate } from "@/lib/domain/birth-date";

import { ClientRowActions } from "./client-row-actions";

/** Text shown when a client has no client company. */
const NO_COMPANY_LABEL = "Sin empresa cliente";

/**
 * Desktop table of clients for the current page.
 *
 * @param props.rows - The clients of the current page.
 */
export function ClientTable({ rows }: { rows: ClientRow[] }) {
  return (
    <div className="hidden md:block">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Nombre</TableHead>
            <TableHead>Fecha de nacimiento</TableHead>
            <TableHead>Empresa interna</TableHead>
            <TableHead>Empresa cliente</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead>
              <span className="sr-only">Acciones</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((client) => (
            <TableRow key={client.id}>
              <TableCell className="font-medium">{client.full_name}</TableCell>
              <TableCell>{formatBirthDate(client.birth_date)}</TableCell>
              <TableCell>{client.internal_company.name}</TableCell>
              <TableCell>
                {client.client_company?.name ?? NO_COMPANY_LABEL}
              </TableCell>
              <TableCell>
                <StatusBadge active={client.active} />
              </TableCell>
              <TableCell className="w-12 text-right">
                <ClientRowActions
                  id={client.id}
                  name={client.full_name}
                  active={client.active}
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/**
 * Phone version of the list: one card per client, stacked, so nothing scrolls
 * sideways.
 *
 * @param props.rows - The clients of the current page.
 */
export function ClientCards({ rows }: { rows: ClientRow[] }) {
  return (
    <ul className="flex flex-col gap-2 md:hidden">
      {rows.map((client) => (
        <li key={client.id}>
          <Card>
            <CardContent className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium">{client.full_name}</span>
                <div className="flex items-center gap-2">
                  <StatusBadge active={client.active} />
                  <ClientRowActions
                    id={client.id}
                    name={client.full_name}
                    active={client.active}
                  />
                </div>
              </div>
              <p className="text-sm text-muted-foreground">
                {formatBirthDate(client.birth_date)} ·{" "}
                {client.internal_company.name}
              </p>
              <p className="text-sm text-muted-foreground">
                {client.client_company?.name ?? NO_COMPANY_LABEL}
              </p>
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  );
}

/**
 * The "Activo" / "Inactivo" badge.
 *
 * @param props.active - Whether the client is active.
 */
function StatusBadge({ active }: { active: boolean }) {
  return active ? (
    <Badge variant="secondary">Activo</Badge>
  ) : (
    <Badge variant="outline">Inactivo</Badge>
  );
}
