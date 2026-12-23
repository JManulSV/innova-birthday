/**
 * Tests for reading the preview parameters (SPEC 07, "Route handlers").
 */
import { describe, expect, it } from "vitest";
import { parsePreviewRequest } from "./preview-request";
import { DEFAULT_TEMPLATE_CONFIG } from "./template-config";

const config = JSON.stringify(DEFAULT_TEMPLATE_CONFIG);

describe("parsePreviewRequest", () => {
  it("reads a valid config and sample", () => {
    const result = parsePreviewRequest(
      new URLSearchParams({ config, sample: "long" }),
    );
    expect(result).toEqual({
      ok: true,
      config: DEFAULT_TEMPLATE_CONFIG,
      sample: "long",
    });
  });

  it("rejects an unknown sample", () => {
    expect(
      parsePreviewRequest(new URLSearchParams({ config, sample: "medium" })),
    ).toEqual({ ok: false });
  });

  it("rejects a missing config or sample", () => {
    expect(
      parsePreviewRequest(new URLSearchParams({ sample: "short" })),
    ).toEqual({
      ok: false,
    });
    expect(parsePreviewRequest(new URLSearchParams({ config }))).toEqual({
      ok: false,
    });
  });

  it("rejects JSON that is not valid", () => {
    expect(
      parsePreviewRequest(
        new URLSearchParams({ config: "{", sample: "short" }),
      ),
    ).toEqual({ ok: false });
  });

  it("rejects a config that fails the schema, such as a box outside the image", () => {
    const outside = {
      ...DEFAULT_TEMPLATE_CONFIG,
      name: { ...DEFAULT_TEMPLATE_CONFIG.name, centerX: 0 },
    };
    expect(
      parsePreviewRequest(
        new URLSearchParams({
          config: JSON.stringify(outside),
          sample: "short",
        }),
      ),
    ).toEqual({ ok: false });
  });
});
