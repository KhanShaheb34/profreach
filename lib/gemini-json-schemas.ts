const stringArray = {
  type: "array",
  items: { type: "string" },
} as const;

export const EMAIL_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    subject: { type: "string" },
    body: { type: "string" },
  },
  required: ["subject", "body"],
} as const;

export const LOOKUP_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    name: { type: "string" },
    email: { type: "string" },
    university: { type: "string" },
    department: { type: "string" },
    country: { type: "string" },
    researchAreas: stringArray,
    recentPapers: stringArray,
    websiteUrl: { type: "string" },
    scholarUrl: { type: "string" },
    hiringStatus: {
      type: "string",
      enum: ["unknown", "actively_hiring", "maybe_hiring", "not_hiring"],
    },
    notes: { type: "string" },
  },
  required: [
    "name",
    "email",
    "university",
    "department",
    "country",
    "researchAreas",
    "recentPapers",
    "websiteUrl",
    "scholarUrl",
    "hiringStatus",
    "notes",
  ],
} as const;

export const MEMORY_JSON_SCHEMA = {
  type: "array",
  items: { type: "string" },
  maxItems: 10,
} as const;

export const RESUME_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    name: { type: "string" },
    email: { type: "string" },
    university: { type: "string" },
    degree: { type: "string" },
    field: { type: "string" },
    gpa: { type: "string" },
    researchInterests: stringArray,
    skills: stringArray,
    publications: stringArray,
    workExperience: { type: "string" },
    summary: { type: "string" },
  },
  required: [
    "name",
    "email",
    "university",
    "degree",
    "field",
    "gpa",
    "researchInterests",
    "skills",
    "publications",
    "workExperience",
    "summary",
  ],
} as const;
