import {
  ApplicationStatus,
  EmailTemplate,
  HiringStatus,
  type Professor,
  type Profile,
} from "@/lib/types";

export const TEST_PROFESSOR: Professor = {
  id: "prof-1",
  name: "Professor Ada",
  email: "ada@example.edu",
  university: "Example University",
  department: "Computer Science",
  country: "US",
  researchAreas: ["Reliable AI"],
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

export const TEST_PROFILE: Profile = {
  name: "Applicant",
  email: "applicant@example.com",
  university: "Example University",
  degree: "MS",
  field: "Computer Science",
  gpa: "4.0",
  researchInterests: ["Reliable AI"],
  skills: ["TypeScript"],
  publications: [],
  workExperience: "",
  summary: "",
};

export const TEST_EMAIL_REQUEST = {
  professor: TEST_PROFESSOR,
  profile: TEST_PROFILE,
  template: EmailTemplate.ColdOutreach,
  memory: [],
  apiKey: "test-gemini-key",
};
