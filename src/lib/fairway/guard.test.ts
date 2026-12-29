import { describe, expect, it } from "vitest";
import { numberTokens, unknownNumbers } from "./guard";

describe("Fairway numeric guard", () => {
  it("normalises currency, percentages and commas", () => {
    expect(numberTokens("€16.01/kg and €1,000 and 12.1%")).toEqual(["16.01", "1000", "12.1"]);
  });

  it("accepts figures present in the mission context", () => {
    expect(
      unknownNumbers(
        ["Direct is €16.01/kg while the hub is €17.39/kg."],
        "facts: direct 16.01, hub 17.39",
      ),
    ).toEqual([]);
  });

  it("treats equivalent numeric formatting as the same figure", () => {
    expect(
      unknownNumbers(
        ["Direct fills 100% and lands at €17.4/kg, a −€0.01/kg gap."],
        "facts: fill 100.0%; direct 17.40; difference −€0.01",
      ),
    ).toEqual([]);
  });

  it("flags an invented figure", () => {
    expect(
      unknownNumbers(
        ["The freight rate is €4,800 and the break-even is 12.1 MT."],
        "facts: break-even 12.1; rates are not supplied",
      ),
    ).toEqual(["4800"]);
  });
});
