import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const authMock = vi.hoisted(() => vi.fn());
vi.mock("@clerk/nextjs/server", () => ({ auth: authMock }));

import * as gemini from "@/lib/gemini";
import { POST } from "./route";

const generateContent = vi.fn();

describe("POST /api/gemini/memory", () => {
  beforeEach(() => {
    authMock.mockResolvedValue({ userId: "user-memory" });
    generateContent.mockResolvedValue({ text: JSON.stringify(["Mention the lab's systems work"]) });
    vi.spyOn(gemini, "getGeminiClient").mockReturnValue({
      models: { generateContent },
    } as never);
  });

  it("uses a schema-constrained array response", async () => {
    const response = await POST(
      new NextRequest("http://localhost/api/gemini/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userMessage: "What should I discuss?",
          assistantMessage: "Mention the lab's systems work.",
          professorName: "Professor Ada",
          apiKey: "test-key",
        }),
      }),
    );

    expect(await response.json()).toEqual({
      memories: ["Mention the lab's systems work"],
    });
    expect(generateContent).toHaveBeenCalledWith(
      expect.objectContaining({
        config: expect.objectContaining({
          responseMimeType: "application/json",
          responseJsonSchema: expect.objectContaining({ type: "array" }),
        }),
      }),
    );
  });
});
