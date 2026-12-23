/**
 * The templates list in two layouts: a table on desktop and stacked cards on
 * phones. Each row shows the background thumbnail, the name, the internal
 * company, the audience and the status.
 *
 * @see SPEC 06, "On the list" and "Interface text"
 */
import Image from "next/image";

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
import type { TemplateRow } from "@/lib/db/templates";
import { audienceLabel } from "@/lib/domain/template-audience";
import { parseTemplateConfig } from "@/lib/domain/template-config";

import { TemplateRowActions } from "./template-row-actions";

/** Default thumbnail size in pixels, keeping the 17:11 proportion of every background. */
const THUMB_WIDTH = 85;
const THUMB_HEIGHT = 55;

/**
 * The thumbnail of a background, served by the private route. It loads lazily
 * and is not optimized again, because the route already serves the final file.
 *
 * @param props.backgroundPath - Object name of the background.
 * @param props.name - Template name, for the alternative text.
 * @param props.width - Width in pixels; defaults to the list size.
 * @param props.height - Height in pixels; defaults to the list size.
 */
export function Thumbnail({
  backgroundPath,
  name,
  width = THUMB_WIDTH,
  height = THUMB_HEIGHT,
}: {
  backgroundPath: string;
  name: string;
  width?: number;
  height?: number;
}) {
  return (
    <Image
      src={`/templates/backgrounds/${backgroundPath}`}
      alt={`Fondo de «${name}»`}
      width={width}
      height={height}
      unoptimized
      loading="lazy"
      className="rounded-md border object-cover"
    />
  );
}

/**
 * The "Activa" / "Inactiva" badge.
 *
 * @param props.active - Whether the template is active.
 */
function StatusBadge({ active }: { active: boolean }) {
  return active ? (
    <Badge variant="secondary">Activa</Badge>
  ) : (
    <Badge variant="outline">Inactiva</Badge>
  );
}

/**
 * The "Sin textos" badge, shown while the template has no saved texts: it
 * makes no greetings until they are saved (SPEC 07).
 *
 * @param props.config - The stored `config` column of the template.
 */
function TextsBadge({ config }: { config: TemplateRow["config"] }) {
  if (parseTemplateConfig(config) !== null) return null;
  return <Badge variant="destructive">Sin textos</Badge>;
}

/**
 * Desktop table of templates, with the thumbnail as the first column.
 *
 * @param props.rows - The templates of the current page.
 */
export function TemplateTable({ rows }: { rows: TemplateRow[] }) {
  return (
    <div className="hidden md:block">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Fondo</TableHead>
            <TableHead>Nombre</TableHead>
            <TableHead>Empresa interna</TableHead>
            <TableHead>Audiencia</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead>
              <span className="sr-only">Acciones</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((template) => (
            <TableRow key={template.id}>
              <TableCell>
                <Thumbnail
                  backgroundPath={template.background_path}
                  name={template.name}
                />
              </TableCell>
              <TableCell className="font-medium">{template.name}</TableCell>
              <TableCell>{template.internal_company.name}</TableCell>
              <TableCell>{audienceLabel(template.audience)}</TableCell>
              <TableCell className="flex flex-wrap gap-1">
                <StatusBadge active={template.active} />
                <TextsBadge config={template.config} />
              </TableCell>
              <TableCell>
                <TemplateRowActions template={template} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/**
 * Phone version of the list: one card per template, stacked, so nothing
 * scrolls sideways.
 *
 * @param props.rows - The templates of the current page.
 */
export function TemplateCards({ rows }: { rows: TemplateRow[] }) {
  return (
    <ul className="flex flex-col gap-2 md:hidden">
      {rows.map((template) => (
        <li key={template.id}>
          <Card>
            <CardContent className="flex items-center gap-3">
              <Thumbnail
                backgroundPath={template.background_path}
                name={template.name}
              />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="truncate font-medium">{template.name}</span>
                <span className="truncate text-sm text-muted-foreground">
                  {template.internal_company.name} ·{" "}
                  {audienceLabel(template.audience)}
                </span>
              </div>
              <div className="flex flex-col items-end gap-1">
                <StatusBadge active={template.active} />
                <TextsBadge config={template.config} />
              </div>
              <TemplateRowActions template={template} />
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  );
}
