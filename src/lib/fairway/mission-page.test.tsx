import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Mission } from "../../../fairway/src/pages/Mission";

vi.mock("../../../fairway/src/components/MissionVoyage", () => ({
  MissionVoyage: () => null,
}));

describe("Fairway mission page", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it("moves from seat choice through pilot, scale and debrief", async () => {
    render(<Mission />);

    expect(await screen.findByRole("heading", { name: "Choose the chair." })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Producer/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Read the chain" }));
    fireEvent.click(await screen.findByRole("button", { name: "Issue the pilot order" }));

    fireEvent.change(screen.getByLabelText("Why this choice?"), {
      target: {
        value:
          "I choose FOB and a letter of credit to protect net receipts and keep the freight risk with the buyer.",
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Commit pilot decision" }));
    fireEvent.click(await screen.findByRole("button", { name: /Accept the counter/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Take the order to 44 MT" }));
    fireEvent.change(screen.getByLabelText("Why this choice?"), {
      target: {
        value:
          "At 44 MT the buyer can fill containers, so I will quote DDP only if the funded legs and cash cycle still work.",
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Commit scale decision" }));
    fireEvent.click(await screen.findByRole("button", { name: /Accept the counter/ }));

    fireEvent.click(await screen.findByRole("button", { name: "Go to the debrief" }));

    expect(
      await screen.findByRole("heading", { name: /The route flipped/ }),
    ).toBeInTheDocument();
    expect(screen.getByText("Six ideas, no leaderboard.")).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText(/Two containers fill completely/));
    expect(screen.getByText(/Matches the model/)).toBeInTheDocument();
    expect(screen.getByText(/What the diagnostics reveal/)).toBeInTheDocument();
    expect(screen.getByText("Transfer bench · unseen case")).toBeInTheDocument();

    const saved = window.localStorage.getItem("fairway:v1:mission:nm-fi-beef-01:producer");
    expect(saved).toContain('"phase":"debrief"');
    expect(saved).toContain('"kind":"producer"');
  }, 15000);
});
