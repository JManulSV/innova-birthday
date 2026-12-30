/**
 * Tests for the list URL parameters and page math (SPEC 02, step 3).
 */
import { describe, expect, it } from "vitest";
import {
  PAGE_SIZE,
  buildListHref,
  getPageRange,
  getTotalPages,
  parseAudience,
  parseCompanyParam,
  parseEmailType,
  parseMonth,
  parsePage,
  parseSendResult,
  parseStatusFilter,
} from "./list-params";

describe("parseStatusFilter", () => {
  it("reads the three known values", () => {
    expect(parseStatusFilter("active")).toBe("active");
    expect(parseStatusFilter("inactive")).toBe("inactive");
    expect(parseStatusFilter("all")).toBe("all");
  });

  it("falls back to active when unknown, missing or repeated", () => {
    expect(parseStatusFilter("deleted")).toBe("active");
    expect(parseStatusFilter("")).toBe("active");
    expect(parseStatusFilter(undefined)).toBe("active");
    expect(parseStatusFilter(["all", "inactive"])).toBe("active");
  });
});

describe("parsePage", () => {
  it("reads a positive whole number", () => {
    expect(parsePage("1")).toBe(1);
    expect(parsePage("7")).toBe(7);
  });

  it("falls back to page 1 for zero, negative, decimal, text, missing or repeated values", () => {
    expect(parsePage("0")).toBe(1);
    expect(parsePage("-3")).toBe(1);
    expect(parsePage("abc")).toBe(1);
    expect(parsePage("2.5")).toBe(1);
    expect(parsePage("1e3")).toBe(1);
    expect(parsePage(undefined)).toBe(1);
    expect(parsePage(["2", "3"])).toBe(1);
  });
});

describe("getPageRange", () => {
  it("returns the first 25 rows for page 1", () => {
    expect(PAGE_SIZE).toBe(25);
    expect(getPageRange(1)).toEqual({ from: 0, to: 24 });
  });

  it("returns rows 25 to 49 for page 2", () => {
    expect(getPageRange(2)).toEqual({ from: 25, to: 49 });
  });
});

describe("getTotalPages", () => {
  it("returns 1 for an empty list", () => {
    expect(getTotalPages(0)).toBe(1);
  });

  it("returns 1 when the rows exactly fill one page", () => {
    expect(getTotalPages(25)).toBe(1);
  });

  it("returns 2 when one row spills onto a second page", () => {
    expect(getTotalPages(26)).toBe(2);
  });
});

describe("buildListHref", () => {
  it("returns the bare path when no value is set", () => {
    expect(buildListHref("/internal-companies", {})).toBe(
      "/internal-companies",
    );
  });

  it("keeps every given value in the query string", () => {
    expect(
      buildListHref("/internal-companies", {
        q: "interna 1",
        status: "all",
        page: 2,
      }),
    ).toBe("/internal-companies?q=interna+1&status=all&page=2");
  });

  it("leaves out an empty search term", () => {
    expect(
      buildListHref("/internal-companies", { q: "", status: "active" }),
    ).toBe("/internal-companies?status=active");
  });

  it("keeps page 1 when it is given explicitly", () => {
    expect(buildListHref("/internal-companies", { page: 1 })).toBe(
      "/internal-companies?page=1",
    );
  });
});

describe("parseMonth", () => {
  it("reads January and December as 1 and 12", () => {
    expect(parseMonth("1")).toBe(1);
    expect(parseMonth("12")).toBe(12);
  });

  it.each([undefined, "", "0", "13", "abc", "01.5", "-1"])(
    "gives undefined (all months) for %j",
    (raw) => {
      expect(parseMonth(raw)).toBeUndefined();
    },
  );

  it("gives undefined when the parameter is repeated", () => {
    expect(parseMonth(["1", "2"])).toBeUndefined();
  });
});

describe("buildListHref with keep", () => {
  it("adds the kept parameters and leaves out empty ones", () => {
    expect(
      buildListHref("/clients", {
        status: "all",
        page: 2,
        keep: { month: "12", clientCompany: "" },
      }),
    ).toBe("/clients?status=all&page=2&month=12");
  });
});

describe("parseAudience", () => {
  it("reads the three known values", () => {
    expect(parseAudience("female")).toBe("female");
    expect(parseAudience("male")).toBe("male");
    expect(parseAudience("universal")).toBe("universal");
  });

  it("means all audiences when unknown, missing, empty or repeated", () => {
    expect(parseAudience("Mujer")).toBeUndefined();
    expect(parseAudience("")).toBeUndefined();
    expect(parseAudience(undefined)).toBeUndefined();
    expect(parseAudience(["female", "male"])).toBeUndefined();
  });
});

describe("parseCompanyParam", () => {
  it("keeps a valid UUID", () => {
    const id = "3f0c9a2e-7b1d-4c3a-9e5f-2a6b8c1d0e4f";
    expect(parseCompanyParam(id)).toBe(id);
  });

  it("ignores missing, repeated, text and invalid values", () => {
    expect(parseCompanyParam(undefined)).toBeUndefined();
    expect(
      parseCompanyParam(["3f0c9a2e-7b1d-4c3a-9e5f-2a6b8c1d0e4f"]),
    ).toBeUndefined();
    expect(parseCompanyParam("abc")).toBeUndefined();
    expect(parseCompanyParam("")).toBeUndefined();
  });
});

describe("parseSendResult", () => {
  it("reads sent and failed", () => {
    expect(parseSendResult("sent")).toBe("sent");
    expect(parseSendResult("failed")).toBe("failed");
  });

  it("means all results when unknown, missing, empty or repeated", () => {
    expect(parseSendResult("active")).toBeUndefined();
    expect(parseSendResult("")).toBeUndefined();
    expect(parseSendResult(undefined)).toBeUndefined();
    expect(parseSendResult(["sent", "failed"])).toBeUndefined();
  });
});

describe("parseEmailType", () => {
  it("reads manual, weekly and monthly", () => {
    expect(parseEmailType("manual")).toBe("manual");
    expect(parseEmailType("weekly")).toBe("weekly");
    expect(parseEmailType("monthly")).toBe("monthly");
  });

  it("means all types when unknown, daily, missing or repeated", () => {
    expect(parseEmailType("daily")).toBeUndefined();
    expect(parseEmailType("Manual")).toBeUndefined();
    expect(parseEmailType(undefined)).toBeUndefined();
    expect(parseEmailType(["weekly", "monthly"])).toBeUndefined();
  });
});
