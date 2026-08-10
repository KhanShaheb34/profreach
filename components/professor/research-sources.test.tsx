import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ResearchSources } from "./research-sources";

describe("ResearchSources", () => {
  it("displays grounded sources as safe, named external links", () => {
    render(
      <ResearchSources
        sources={[{ title: "Faculty profile", url: "https://example.edu/ada" }]}
      />,
    );

    expect(screen.getByText("AI research sources")).toBeVisible();
    expect(screen.getByRole("link", { name: /Faculty profile/ })).toHaveAttribute(
      "href",
      "https://example.edu/ada",
    );
  });
});
