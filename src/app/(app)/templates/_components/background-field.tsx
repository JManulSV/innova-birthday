/**
 * The "Fondo" field of the template form. When creating it shows the size
 * rules; when editing it also shows the current background and makes the new
 * file optional. A file input cannot be filled from code, so the chosen file
 * stays in the input until the form is submitted.
 *
 * @see SPEC 06, "Interface text" and "Form behavior"
 */
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  BACKGROUND_HEIGHT,
  BACKGROUND_WIDTH,
} from "@/lib/domain/template-background";

import { Thumbnail } from "./template-table";

/** Size of the current background preview, keeping the 17:11 proportion. */
const PREVIEW_WIDTH = 170;
const PREVIEW_HEIGHT = 110;

/** Props of {@link BackgroundField}. */
type Props = {
  /** Current background of the template being edited; omitted when creating. */
  current?: { backgroundPath: string; name: string };
  /** Spanish message for the background, if it has an error. */
  error?: string;
};

/**
 * Renders the background label, the help text, the current preview (edit only)
 * and the file input.
 *
 * @param props.current - The template being edited, with its current background.
 * @param props.error - The error message to show under the input.
 */
export function BackgroundField({ current, error }: Props) {
  const helpId = "background-help";
  const errorId = "background-error";

  return (
    <div className="flex flex-col gap-2">
      {current ? (
        <>
          <span className="text-sm font-medium">Fondo actual</span>
          <Thumbnail
            backgroundPath={current.backgroundPath}
            name={current.name}
            width={PREVIEW_WIDTH}
            height={PREVIEW_HEIGHT}
          />
          <Label htmlFor="background">Cambiar fondo (opcional)</Label>
        </>
      ) : (
        <Label htmlFor="background">Fondo</Label>
      )}
      <p id={helpId} className="text-sm text-muted-foreground">
        PNG o JPG de {BACKGROUND_WIDTH} × {BACKGROUND_HEIGHT} píxeles, máximo 4
        MB. Sin el nombre ni la fecha del cliente.
      </p>
      <Input
        id="background"
        name="background"
        type="file"
        accept="image/png,image/jpeg"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${helpId} ${errorId}` : helpId}
      />
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
