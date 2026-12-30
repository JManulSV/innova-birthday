/**
 * Tests for the search escaping shared by the lists (SPEC 11, step 3).
 */
import { describe, expect, it } from "vitest";
import { escapeLike } from "./escape-like";

describe("escapeLike", () => {
  it("leaves plain text unchanged", () => {
    expect(escapeLike("María López")).toBe("María López");
  });

  it("escapes % and _ so they match literally", () => {
    expect(escapeLike("100%")).toBe("100\\%");
    expect(escapeLike("a_b")).toBe("a\\_b");
  });

  it("escapes the escape character itself", () => {
    expect(escapeLike("a\\b")).toBe("a\\\\b");
  });
});
