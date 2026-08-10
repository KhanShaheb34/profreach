// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const authMock = vi.hoisted(() => vi.fn());
vi.mock("@clerk/nextjs/server", () => ({ auth: authMock }));

import * as gemini from "@/lib/gemini";
import { POST } from "./route";

const generateContent = vi.fn();

function resumeRequest(contents: string) {
  const form = new FormData();
  form.set("apiKey", "test-key");
  form.set(
    "file",
    new File([contents], "resume.pdf", { type: "application/pdf" }),
  );
  return new NextRequest("http://localhost/api/gemini/resume", {
    method: "POST",
    body: form,
  });
}

describe("POST /api/gemini/resume", () => {
  beforeEach(() => {
    authMock.mockResolvedValue({ userId: "user-resume" });
    generateContent.mockResolvedValue({
      text: JSON.stringify({
        name: "Applicant",
        email: "applicant@example.com",
        university: "Example University",
        degree: "MS",
        field: "Computer Science",
        gpa: "4.0",
        researchInterests: ["AI"],
        skills: ["TypeScript"],
        publications: [],
        workExperience: "Research assistant",
        summary: "Graduate applicant",
      }),
    });
    vi.spyOn(gemini, "getGeminiClient").mockReturnValue({
      models: { generateContent },
    } as never);
  });

  it("rejects files whose bytes are not a PDF", async () => {
    const response = await POST(resumeRequest("not a pdf"));

    expect(response.status).toBe(400);
    expect(generateContent).not.toHaveBeenCalled();
  });

  it("uses structured output for a verified PDF", async () => {
    const response = await POST(resumeRequest("%PDF-1.7\nfixture"));

    expect(response.status).toBe(200);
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
