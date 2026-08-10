import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const authMock = vi.hoisted(() => vi.fn());

vi.mock("@clerk/nextjs/server", () => ({ auth: authMock }));

import * as gemini from "@/lib/gemini";
import { POST } from "./route";

const generateContent = vi.fn();

describe("POST /api/gemini/lookup", () => {
  beforeEach(() => {
    authMock.mockResolvedValue({ userId: "user-1" });
    generateContent.mockResolvedValue({
      text: JSON.stringify({
        name: "Professor Ada",
        email: "ada@example.edu",
        university: "Example University",
        department: "Computer Science",
        country: "US",
        researchAreas: ["Reliable AI"],
        recentPapers: ["Reliable Models"],
        websiteUrl: "https://example.edu/ada",
        scholarUrl: "https://scholar.google.com/example",
        hiringStatus: "unknown",
        notes: "Works on reliable models.",
      }),
      candidates: [
        {
          groundingMetadata: {
            groundingChunks: [
              { web: { title: "Faculty profile", uri: "https://example.edu/ada" } },
              { web: { title: "Unsafe", uri: "javascript:alert(1)" } },
            ],
          },
        },
      ],
    });
    vi.spyOn(gemini, "getGeminiClient").mockReturnValue({
      models: { generateContent },
    } as never);
  });

  it("returns safe grounding sources with the professor record", async () => {
    const response = await POST(
      new NextRequest("http://localhost/api/gemini/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: "Professor Ada", apiKey: "test-key" }),
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      name: "Professor Ada",
      sources: [{ title: "Faculty profile", url: "https://example.edu/ada" }],
    });
    expect(generateContent).toHaveBeenCalledWith(
      expect.objectContaining({
        config: expect.objectContaining({
          tools: [{ googleSearch: {} }],
          responseMimeType: "application/json",
          responseJsonSchema: expect.objectContaining({ type: "object" }),
        }),
      }),
    );
  });
});
