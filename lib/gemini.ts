import { GoogleGenAI, type GenerateContentResponse, type Part } from "@google/genai";
import type { ZodType } from "zod";
import type { GeminiTextPart, ResearchSource } from "./types";
import { safeExternalUrl } from "./safe-url";

export const GEMINI_FLASH_MODEL = "gemini-3.6-flash";

export function getGeminiClient(apiKey: string) {
  if (!apiKey) throw new Error("Gemini API key not configured");
  return new GoogleGenAI({ apiKey });
}

export function getGeminiText(response: GenerateContentResponse): string {
  const text = response.text;
  if (!text) throw new Error("Gemini returned an empty response");
  return text;
}

export function parseGeminiJson<T>(
  response: GenerateContentResponse,
  schema: ZodType<T>,
): T {
  return schema.parse(JSON.parse(getGeminiText(response)));
}

export function extractGroundingSources(
  response: GenerateContentResponse,
): ResearchSource[] {
  const sources = new Map<string, ResearchSource>();

  for (const candidate of response.candidates ?? []) {
    for (const chunk of candidate.groundingMetadata?.groundingChunks ?? []) {
      const url = safeExternalUrl(chunk.web?.uri);
      if (!url || sources.has(url)) continue;
      sources.set(url, {
        title: chunk.web?.title?.trim() || new URL(url).hostname,
        url,
      });
    }
  }

  return [...sources.values()].slice(0, 20);
}

export function extractGeminiTextParts(parts: Part[] | undefined): GeminiTextPart[] {
  if (!parts) return [];
  return parts.flatMap((part) => {
    const next: GeminiTextPart = {};
    if (typeof part.text === "string") next.text = part.text;
    if (typeof part.thought === "boolean") next.thought = part.thought;
    if (typeof part.thoughtSignature === "string") {
      next.thoughtSignature = part.thoughtSignature;
    }
    return Object.keys(next).length ? [next] : [];
  });
}
