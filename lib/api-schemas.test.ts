import { describe, expect, it } from "vitest";
import { chatRequestSchema, lookupResponseSchema } from "./api-schemas";
import { ApplicationStatus, HiringStatus } from "./types";

const professor = {
  id: "prof-1",
  name: "Professor Ada",
  email: "ada@example.edu",
  university: "Example University",
  department: "Computer Science",
  country: "US",
  researchAreas: ["AI"],
  recentPapers: ["Reliable Models"],
  websiteUrl: "https://example.edu/ada",
  scholarUrl: "https://scholar.google.com/example",
  hiringStatus: HiringStatus.Unknown,
  applicationStatus: ApplicationStatus.Interested,
  notes: "",
  lastContacted: null,
  createdAt: "2026-08-10T00:00:00.000Z",
  updatedAt: "2026-08-10T00:00:00.000Z",
};

const profile = {
  name: "Applicant",
  email: "applicant@example.com",
  university: "Example University",
  degree: "MS",
  field: "Computer Science",
  gpa: "4.0",
  researchInterests: ["AI"],
  skills: ["TypeScript"],
  publications: [],
  workExperience: "",
  summary: "",
};

describe("AI request boundaries", () => {
  it("rejects chat messages above the supported request limit", () => {
    const result = chatRequestSchema.safeParse({
      message: "x".repeat(4_001),
      professor,
      profile,
      memory: [],
      history: [],
      apiKey: "test-key",
    });

    expect(result.success).toBe(false);
  });

  it("rejects chat histories above the supported turn limit", () => {
    const result = chatRequestSchema.safeParse({
      message: "Hello",
      professor,
      profile,
      memory: [],
      history: Array.from({ length: 41 }, (_, index) => ({
        role: index % 2 === 0 ? "user" : "assistant",
        content: `Message ${index}`,
      })),
      apiKey: "test-key",
    });

    expect(result.success).toBe(false);
  });
});

describe("AI URL normalization", () => {
  it("removes active URL schemes from grounded professor data", () => {
    const parsed = lookupResponseSchema.parse({
      websiteUrl: "javascript:alert(1)",
      scholarUrl: "data:text/html,unsafe",
    });

    expect(parsed.websiteUrl).toBe("");
    expect(parsed.scholarUrl).toBe("");
  });
});
