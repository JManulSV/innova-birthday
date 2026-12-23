/**
 * The live preview of the Textos page: two greetings, with a short and a long
 * sample name, made by the server with the values on the form. A new request
 * waits 400 ms after the last change and cancels the one before it, so an
 * older answer never replaces a newer one.
 *
 * @see SPEC 07, "Textos page" and "Route handlers"
 */
"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import type { TemplateConfig } from "@/lib/domain/template-config";

/** Wait after the last change before asking the server, in milliseconds. */
const DEBOUNCE_MS = 400;

/** Message when the preview cannot be made for a reason other than a 422. */
const FAILED_MESSAGE =
  "No se pudo generar la vista previa. Vuelve a intentarlo.";

/** What one preview image shows. */
type PreviewState =
  | { status: "idle" }
  | { status: "loading"; src?: string }
  | { status: "ready"; src: string }
  | { status: "error"; message: string };

/** Props of {@link GreetingPreview}. */
type Props = {
  templateId: string;
  /** Settings that passed the schema, or `null` while they are not valid. */
  config: TemplateConfig | null;
};

/**
 * Shows one preview image: requests it after the debounce, keeps the previous
 * image dimmed while the new one loads, and shows the message of a 422 in its
 * place.
 *
 * @param props.templateId - The template whose preview is requested.
 * @param props.config - The settings to preview, or `null` to make no request.
 * @param props.sample - Which sample name to use.
 * @param props.label - The caption of the image.
 */
function PreviewImage({
  templateId,
  config,
  sample,
  label,
}: Props & { sample: "short" | "long"; label: string }) {
  const [state, setState] = useState<PreviewState>({ status: "idle" });
  const currentSrc = useRef<string | null>(null);
  const key = config ? JSON.stringify(config) : null;

  useEffect(() => {
    if (key === null) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setState((previous) => ({
        status: "loading",
        src: previous.status === "ready" ? previous.src : undefined,
      }));

      try {
        const params = new URLSearchParams({ config: key, sample });
        const response = await fetch(
          `/templates/${templateId}/preview?${params}`,
          { signal: controller.signal, cache: "no-store" },
        );

        if (!response.ok) {
          const message =
            response.status === 422 ? await response.text() : FAILED_MESSAGE;
          if (controller.signal.aborted) return;
          setState({ status: "error", message });
          return;
        }

        const blob = await response.blob();
        if (controller.signal.aborted) return;

        const src = URL.createObjectURL(blob);
        if (currentSrc.current) URL.revokeObjectURL(currentSrc.current);
        currentSrc.current = src;
        setState({ status: "ready", src });
      } catch {
        if (controller.signal.aborted) return;
        setState({ status: "error", message: FAILED_MESSAGE });
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, templateId, sample]);

  // Frees the last image when the preview leaves the page.
  useEffect(() => {
    return () => {
      if (currentSrc.current) URL.revokeObjectURL(currentSrc.current);
    };
  }, []);

  const src =
    state.status === "ready" || state.status === "loading"
      ? state.src
      : undefined;

  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="text-sm text-muted-foreground">{label}</figcaption>
      <div className="relative flex aspect-[17/11] w-full items-center justify-center overflow-hidden rounded-lg border bg-muted">
        {src && (
          // next/image cannot show a blob: URL made in the browser.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt="Vista previa de la felicitación"
            className={`h-full w-full object-contain transition-opacity ${
              state.status === "loading" ? "opacity-50" : ""
            }`}
          />
        )}
        {state.status === "loading" && (
          <Loader2 className="absolute size-6 animate-spin text-muted-foreground" />
        )}
        {state.status === "error" && (
          <p role="alert" className="p-4 text-center text-sm text-destructive">
            {state.message}
          </p>
        )}
        {state.status === "idle" && (
          <p className="p-4 text-center text-sm text-muted-foreground">
            La vista previa aparece cuando los valores son válidos.
          </p>
        )}
      </div>
    </figure>
  );
}

/**
 * The two previews of the Textos page, with a short and a long sample name.
 *
 * @param props - The template and the settings to preview.
 */
export function GreetingPreview({ templateId, config }: Props) {
  return (
    <section className="flex flex-col gap-4" aria-labelledby="preview-title">
      <h2 id="preview-title" className="text-lg font-medium">
        Vista previa
      </h2>
      <PreviewImage
        templateId={templateId}
        config={config}
        sample="short"
        label="Nombre corto"
      />
      <PreviewImage
        templateId={templateId}
        config={config}
        sample="long"
        label="Nombre largo"
      />
    </section>
  );
}
