import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ProfessorDetail } from "./professor-detail";

vi.mock("./professor-info-panel", () => ({ ProfessorInfoPanel: () => null }));
vi.mock("./email-draft-section", () => ({ EmailDraftSection: () => null }));
vi.mock("./chat-section", () => ({ ChatSection: () => null }));

describe("ProfessorDetail", () => {
  it("shows a not-found state after client storage hydration", async () => {
    render(<ProfessorDetail id="missing-professor" />);

    expect(await screen.findByText("Professor not found")).toBeVisible();
  });
});
