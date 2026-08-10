import { z } from "zod";
import {
  ApplicationStatus,
  EmailTemplate,
  HiringStatus,
} from "./types";
import { safeExternalUrl } from "./safe-url";

const shortText = z.string().max(500);
const mediumText = z.string().max(4_000);
const longText = z.string().max(12_000);
const externalUrl = z.string().default("").transform(safeExternalUrl);
const researchSourceSchema = z.object({
  title: shortText,
  url: externalUrl,
});

export const professorSchema = z.object({
  id: z.string().min(1).max(200),
  name: shortText,
  email: shortText,
  university: shortText,
  department: shortText,
  country: shortText,
  researchAreas: z.array(shortText).max(50),
  recentPapers: z.array(mediumText).max(50),
  websiteUrl: externalUrl,
  scholarUrl: externalUrl,
  sources: z.array(researchSourceSchema).max(20).optional(),
  hiringStatus: z.nativeEnum(HiringStatus),
  applicationStatus: z.nativeEnum(ApplicationStatus),
  notes: longText,
  lastContacted: z.string().max(100).nullable(),
  createdAt: z.string().max(100),
  updatedAt: z.string().max(100),
});

export const profileSchema = z.object({
  name: shortText,
  email: shortText,
  university: shortText,
  degree: shortText,
  field: shortText,
  gpa: z.string().max(50),
  researchInterests: z.array(shortText).max(50),
  skills: z.array(shortText).max(100),
  publications: z.array(mediumText).max(100),
  workExperience: longText,
  summary: longText,
});

const contextMemorySchema = z.object({
  content: z.string().max(2_000),
});

const geminiTextPartSchema = z.object({
  text: longText.optional(),
  thought: z.boolean().optional(),
  thoughtSignature: z.string().max(16_000).optional(),
});

const chatHistorySchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: longText,
  geminiParts: z.array(geminiTextPartSchema).max(100).optional(),
});

export const chatRequestSchema = z.object({
  message: z.string().trim().min(1).max(4_000),
  professor: professorSchema,
  profile: profileSchema,
  memory: z.array(contextMemorySchema).max(25).default([]),
  history: z.array(chatHistorySchema).max(40).default([]),
  apiKey: z.string().trim().min(1).max(256),
});

export const emailRequestSchema = z.object({
  professor: professorSchema,
  profile: profileSchema,
  template: z.nativeEnum(EmailTemplate),
  memory: z.array(contextMemorySchema).max(25).default([]),
  apiKey: z.string().trim().min(1).max(256),
});

export const emailResponseSchema = z.object({
  subject: z.string().default(""),
  body: z.string().default(""),
});

export const lookupRequestSchema = z.object({
  query: z.string().trim().min(1).max(500),
  apiKey: z.string().trim().min(1).max(256),
});

export const lookupResponseSchema = z.object({
  name: z.string().default(""),
  email: z.string().default(""),
  university: z.string().default(""),
  department: z.string().default(""),
  country: z.string().default(""),
  researchAreas: z.array(z.string()).default([]),
  recentPapers: z.array(z.string()).default([]),
  websiteUrl: externalUrl,
  scholarUrl: externalUrl,
  hiringStatus: z.nativeEnum(HiringStatus).catch(HiringStatus.Unknown),
  notes: z.string().default(""),
});

export const memoryRequestSchema = z.object({
  userMessage: z.string().trim().min(1).max(4_000),
  assistantMessage: z.string().trim().min(1).max(12_000),
  professorName: z.string().trim().min(1).max(500),
  apiKey: z.string().trim().max(256).optional(),
});

export const memoryResponseSchema = z.array(z.string().trim()).default([]);

const resumeStringField = z.preprocess(
  (value) => (value == null ? "" : value),
  z.string(),
).catch("").default("");

const resumeStringArrayField = z.preprocess(
  (value) =>
    Array.isArray(value)
      ? value.filter((item): item is string => typeof item === "string")
      : [],
  z.array(z.string()),
).default([]);

export const resumeResponseSchema = z.object({
  name: resumeStringField,
  email: resumeStringField,
  university: resumeStringField,
  degree: resumeStringField,
  field: resumeStringField,
  gpa: resumeStringField,
  researchInterests: resumeStringArrayField,
  skills: resumeStringArrayField,
  publications: resumeStringArrayField,
  workExperience: resumeStringField,
  summary: resumeStringField,
});
