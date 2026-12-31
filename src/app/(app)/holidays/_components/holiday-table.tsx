/**
 * Rows of Feriados: a table on desktop and stacked cards on phones. Both show
 * the same data: date, name and type, and the row menu (edit and delete).
 *
 * @see SPEC 12, "Screen"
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
import type { Holiday, HolidayKind } from "@/lib/db/holidays";
import { dayHeading } from "@/lib/domain/birthday-labels";

import { HolidayRowActions } from "./holiday-row-actions";

/**
 * The Spanish name of a holiday kind, as the Tipo column shows it.
 *
 * @param kind - The kind stored in the database.
 * @returns "Oficial" or "De la empresa".
 */
export function holidayKindLabel(kind: HolidayKind): string {
  return kind === "official" ? "Oficial" : "De la empresa";
}

/**
 * Desktop table of the holidays of a year, in date order.
 *
 * @param props.holidays - The holidays on screen.
 */
export function HolidayTable({ holidays }: { holidays: Holiday[] }) {
  return (
    <div className="hidden md:block">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Fecha</TableHead>
            <TableHead>Nombre</TableHead>
            <TableHead>Tipo</TableHead>
            <TableHead>
              <span className="sr-only">Acciones</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {holidays.map((holiday) => (
            <TableRow key={holiday.date}>
              <TableCell>{dayHeading(holiday.date)}</TableCell>
              <TableCell className="font-medium">{holiday.name}</TableCell>
              <TableCell>{holidayKindLabel(holiday.kind)}</TableCell>
              <TableCell>
                <HolidayRowActions holiday={holiday} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/**
 * Phone cards of the holidays of a year, in date order.
 *
 * @param props.holidays - The holidays on screen.
 */
export function HolidayCards({ holidays }: { holidays: Holiday[] }) {
  return (
    <div className="flex flex-col gap-2 md:hidden">
      {holidays.map((holiday) => (
        <Card key={holiday.date}>
          <CardContent className="flex items-start justify-between gap-2">
            <div className="flex flex-col gap-1">
              <span className="text-sm text-muted-foreground">
                {dayHeading(holiday.date)}
              </span>
              <span className="font-medium">{holiday.name}</span>
              <Badge variant="outline" className="w-fit">
                {holidayKindLabel(holiday.kind)}
              </Badge>
            </div>
            <HolidayRowActions holiday={holiday} />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
