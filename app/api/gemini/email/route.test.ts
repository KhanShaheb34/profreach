import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { TEST_EMAIL_REQUEST } from "@/test/fixtures";

const authMock = vi.hoisted(() => vi.fn());

vi.mock("@clerk/nextjs/server", () => ({ auth: authMock }));

import * as gemini from "@/lib/gemini";
import { POST } from "./route";

const generateContent = vi.fn();

function request() {
  return new NextRequest("http://localhost/api/gemini/email", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(TEST_EMAIL_REQUEST),
  });
}

describe("POST /api/gemini/email", () => {
  beforeEach(() => {
    authMock.mockResolvedValue({ userId: "user-1" });
    generateContent.mockResolvedValue({
      text: JSON.stringify({ subject: "Research fit", body: "Hello Professor Ada" }),
    });
    vi.spyOn(gemini, "getGeminiClient").mockReturnValue({
      models: { generateContent },
    } as never);
  });

  it("rejects requests without an authenticated Clerk user", async () => {
    authMock.mockResolvedValue({ userId: null });

    const response = await POST(request());

    expect(response.status).toBe(401);
    expect(generateContent).not.toHaveBeenCalled();
  });

  it("requests schema-constrained JSON and returns the validated contract", async () => {
    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      subject: "Research fit",
      body: "Hello Professor Ada",
    });
    expect(generateContent).toHaveBeenCalledWith(
      expect.objectContaining({
        config: expect.objectContaining({
          responseMimeType: "application/json",
          responseJsonSchema: expect.objectContaining({ type: "object" }),
        }),
      }),
    );
  });
});
