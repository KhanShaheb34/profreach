import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApplicationStatus, HiringStatus, type AppData } from "./types";

const documentDb = vi.hoisted(() => ({
  addDocumentToDb: vi.fn(),
  deleteDocumentFromDb: vi.fn(),
  getAllDocumentsFromDb: vi.fn(),
  saveAllDocumentsToDb: vi.fn(),
}));

vi.mock("./document-db", () => documentDb);

import {
  getChats,
  getProfessors,
  importAll,
  setProfessors,
} from "./storage";

function professor(id: string, name: string) {
  return {
    id,
    name,
    email: "",
    university: "",
    department: "",
    country: "",
    researchAreas: [],
    recentPapers: [],
    websiteUrl: "",
    scholarUrl: "",
    hiringStatus: HiringStatus.Unknown,
    applicationStatus: ApplicationStatus.Interested,
    notes: "",
    lastContacted: null,
    createdAt: "2026-08-10T00:00:00.000Z",
    updatedAt: "2026-08-10T00:00:00.000Z",
  };
}

const emptyProfile = {
  name: "",
  email: "",
  university: "",
  degree: "",
  field: "",
  gpa: "",
  researchInterests: [],
  skills: [],
  publications: [],
  workExperience: "",
  summary: "",
};

function backup(overrides: Partial<AppData> = {}): AppData {
  return {
    professors: [],
    profile: emptyProfile,
    documents: [],
    memory: [],
    chats: [],
    drafts: [],
    ...overrides,
  };
}

describe("backup import", () => {
  beforeEach(() => {
    documentDb.getAllDocumentsFromDb.mockResolvedValue([]);
    documentDb.saveAllDocumentsToDb.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("restores the previous data when an IndexedDB replacement fails", async () => {
    setProfessors([professor("old", "Existing Professor")]);
    documentDb.saveAllDocumentsToDb.mockRejectedValueOnce(
      new Error("IndexedDB quota exceeded"),
    );

    await expect(
      importAll(backup({ professors: [professor("new", "Imported Professor")] })),
    ).rejects.toThrow("IndexedDB quota exceeded");

    expect(getProfessors()).toEqual([professor("old", "Existing Professor")]);
  });

  it("preserves Gemini thought-signature parts through import", async () => {
    await importAll(
      backup({
        chats: [
          {
            id: "chat-1",
            professorId: "prof-1",
            role: "assistant",
            content: "A useful answer",
            geminiParts: [
              { text: "A useful answer" },
              { text: "", thoughtSignature: "opaque-signature" },
            ],
            createdAt: "2026-08-10T00:00:00.000Z",
          },
        ],
      }),
    );

    expect(getChats()[0]).toMatchObject({
      geminiParts: [
        { text: "A useful answer" },
        { text: "", thoughtSignature: "opaque-signature" },
      ],
    });
  });

  it("reports when restoring the pre-import snapshot is incomplete", async () => {
    setProfessors([professor("old", "Existing Professor")]);
    documentDb.saveAllDocumentsToDb
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("rollback storage failure"));
    vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
      throw new Error("localStorage quota exceeded");
    });

    await expect(
      importAll(backup({ professors: [professor("new", "Imported Professor")] })),
    ).rejects.toMatchObject({
      name: "ImportRollbackError",
      message: expect.stringContaining("rollback was incomplete"),
    });
  });
});
