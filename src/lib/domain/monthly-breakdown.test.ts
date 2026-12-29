/**
 * Tests for the breakdown of the monthly summary (SPEC 10, step 4).
 */
import { describe, expect, it } from "vitest";

import { getPeriod } from "./birthday-period";
import { breakdownByWeek } from "./monthly-breakdown";

const JANUARY = getPeriod("month", "2027-01-01");
const COMPANY_1 = "Empresa interna 01";
const COMPANY_2 = "Empresa interna 02";

const DAYS = [
  {
    date: "2027-01-05",
    clients: [
      { fullName: "Cliente 04", internalCompany: COMPANY_2 },
      { fullName: "Cliente 03", internalCompany: COMPANY_1 },
      { fullName: "Cliente 02", internalCompany: COMPANY_1 },
    ],
  },
  {
    date: "2027-01-09",
    clients: [{ fullName: "Cliente 01", internalCompany: COMPANY_1 }],
  },
  {
    date: "2027-01-31",
    clients: [{ fullName: "Cliente 05", internalCompany: COMPANY_2 }],
  },
];

describe("breakdownByWeek", () => {
  it("includes the weeks with no birthdays, with total 0", () => {
    const { weeks } = breakdownByWeek(DAYS, JANUARY);

    expect(weeks.map(({ total }) => total)).toEqual([0, 4, 0, 0, 1]);
    expect(weeks[0]).toEqual({
      period: { from: "2027-01-01", to: "2027-01-03" },
      total: 0,
      companies: [],
    });
  });

  it("groups a week by company, with clients by date and then by name", () => {
    expect(breakdownByWeek(DAYS, JANUARY).weeks[1].companies).toEqual([
      {
        name: COMPANY_1,
        clients: [
          { fullName: "Cliente 02", date: "2027-01-05" },
          { fullName: "Cliente 03", date: "2027-01-05" },
          { fullName: "Cliente 01", date: "2027-01-09" },
        ],
      },
      {
        name: COMPANY_2,
        clients: [{ fullName: "Cliente 04", date: "2027-01-05" }],
      },
    ]);
  });

  it("sorts names in Spanish order, accents included", () => {
    const days = [
      {
        date: "2027-01-05",
        clients: ["Zoe", "Beatriz", "Álvaro"].map((fullName) => ({
          fullName,
          internalCompany: COMPANY_1,
        })),
      },
    ];
    const [company] = breakdownByWeek(days, JANUARY).weeks[1].companies;
    expect(company.clients.map(({ fullName }) => fullName)).toEqual([
      "Álvaro",
      "Beatriz",
      "Zoe",
    ]);
  });

  it("adds the weeks up to the total, with birthdays on both ends of the month", () => {
    const days = ["2027-01-01", "2027-01-03", "2027-01-04", "2027-01-31"].map(
      (date) => ({
        date,
        clients: [{ fullName: "Cliente 01", internalCompany: COMPANY_1 }],
      }),
    );
    const { total, weeks } = breakdownByWeek(days, JANUARY);

    expect(total).toBe(4);
    expect(weeks.map((week) => week.total)).toEqual([2, 1, 0, 0, 1]);
  });

  it("returns total 0 and every week for a month with no birthdays", () => {
    const { total, weeks } = breakdownByWeek([], JANUARY);
    expect(total).toBe(0);
    expect(weeks).toHaveLength(5);
  });
});
