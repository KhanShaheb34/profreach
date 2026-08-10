import { GoogleGenAI, type GenerateContentResponse } from "@google/genai";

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
