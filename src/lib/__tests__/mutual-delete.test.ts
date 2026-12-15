import { describe, expect, it } from "vitest";
import { evaluateMutualDelete } from "@/lib/mutual-delete";

describe("Mutual-Approval Deletion State Machine", () => {
  it("allows requesting deletion on an active item and prevents duplicate requests", () => {
    expect(
      evaluateMutualDelete({ delete_requested_by: null }, "partner_a", "request")
        .allowed
    ).toBe(true);

    expect(
      evaluateMutualDelete(
        { delete_requested_by: "partner_a" },
        "partner_b",
        "request"
      ).allowed
    ).toBe(false);
  });

  it("blocks requester from approving their own delete request", () => {
    const res = evaluateMutualDelete(
      { delete_requested_by: "partner_a" },
      "partner_a",
      "approve"
    );
    expect(res.allowed).toBe(false);
  });

  it("allows the OTHER partner to approve or reject", () => {
    expect(
      evaluateMutualDelete(
        { delete_requested_by: "partner_a" },
        "partner_b",
        "approve"
      ).allowed
    ).toBe(true);

    expect(
      evaluateMutualDelete(
        { delete_requested_by: "partner_a" },
        "partner_b",
        "reject"
      ).allowed
    ).toBe(true);
  });

  it("allows only the original requester to cancel their request", () => {
    expect(
      evaluateMutualDelete(
        { delete_requested_by: "partner_a" },
        "partner_a",
        "cancel"
      ).allowed
    ).toBe(true);

    expect(
      evaluateMutualDelete(
        { delete_requested_by: "partner_a" },
        "partner_b",
        "cancel"
      ).allowed
    ).toBe(false);
  });
});
