/**
 * Tests for the DEV_ORIGIN parser (development setting, see .env.example).
 */
import { describe, expect, it } from "vitest";

import { parseDevOrigins } from "./dev-origins";

describe("parseDevOrigins", () => {
  it("returns an empty list when the variable is not set", () => {
    expect(parseDevOrigins(undefined)).toEqual([]);
    expect(parseDevOrigins("")).toEqual([]);
  });

  it("reads one address", () => {
    expect(parseDevOrigins("192.168.1.20")).toEqual(["192.168.1.20"]);
  });

  it("reads several addresses separated by commas, ignoring spaces and empty entries", () => {
    expect(parseDevOrigins(" 192.168.1.20 , 192.168.1.30,,")).toEqual([
      "192.168.1.20",
      "192.168.1.30",
    ]);
  });
});
