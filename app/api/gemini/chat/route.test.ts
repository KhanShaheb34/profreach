import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { TEST_PROFESSOR, TEST_PROFILE } from "@/test/fixtures";

const authMock = vi.hoisted(() => vi.fn());

vi.mock("@clerk/nextjs/server", () => ({ auth: authMock }));

import * as gemini from "@/lib/gemini";
import { POST } from "./route";

const generateContentStream = vi.fn();

async function* responseChunks() {
  yield {
    text: "A useful answer",
    candidates: [
      { content: { role: "model", parts: [{ text: "A useful answer" }] } },
    ],
  };
  yield {
    text: "",
    candidates: [
      {
        content: {
          role: "model",
          parts: [{ text: "", thoughtSignature: "opaque-signature" }],
        },
      },
    ],
  };
}

describe("POST /api/gemini/chat", () => {
  beforeEach(() => {
    authMock.mockResolvedValue({ userId: "user-1" });
    generateContentStream.mockResolvedValue(responseChunks());
    vi.spyOn(gemini, "getGeminiClient").mockReturnValue({
      models: { generateContentStream },
      chats: {
        create: () => ({
          sendMessageStream: async () => responseChunks(),
        }),
      },
    } as never);
  });

  it("round-trips thought signatures and streams metadata as NDJSON", async () => {
    const response = await POST(
      new NextRequest("http://localhost/api/gemini/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: "What should I mention?",
          professor: TEST_PROFESSOR,
          profile: TEST_PROFILE,
          memory: [],
          history: [
            { role: "user", content: "Tell me about the lab" },
            {
              role: "assistant",
              content: "The lab studies reliable AI.",
              geminiParts: [
                { text: "The lab studies reliable AI." },
                { text: "", thoughtSignature: "previous-signature" },
              ],
            },
          ],
          apiKey: "test-key",
        }),
      }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/x-ndjson");
    const records = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(records).toEqual([
      { type: "text", text: "A useful answer" },
      {
        type: "metadata",
        parts: [
          { text: "A useful answer" },
          { text: "", thoughtSignature: "opaque-signature" },
        ],
      },
    ]);
    expect(generateContentStream).toHaveBeenCalledWith(
      expect.objectContaining({
        contents: expect.arrayContaining([
          expect.objectContaining({
            role: "model",
            parts: [
              { text: "The lab studies reliable AI." },
              { text: "", thoughtSignature: "previous-signature" },
            ],
          }),
        ]),
        config: expect.objectContaining({
          systemInstruction: expect.stringContaining("AI research advisor"),
        }),
      }),
    );
  });
});
