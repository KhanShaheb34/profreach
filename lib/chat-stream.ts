import type { GeminiTextPart } from "./types";

type ChatStreamRecord =
  | { type: "text"; text: string }
  | { type: "metadata"; parts: GeminiTextPart[] };

function isGeminiTextPart(value: unknown): value is GeminiTextPart {
  if (!value || typeof value !== "object") return false;
  const part = value as Record<string, unknown>;
  return (
    (typeof part.text === "string" ||
      typeof part.thought === "boolean" ||
      typeof part.thoughtSignature === "string") &&
    (part.text === undefined || typeof part.text === "string") &&
    (part.thought === undefined || typeof part.thought === "boolean") &&
    (part.thoughtSignature === undefined ||
      typeof part.thoughtSignature === "string")
  );
}

function parseRecord(line: string): ChatStreamRecord {
  const value: unknown = JSON.parse(line);
  if (!value || typeof value !== "object") {
    throw new Error("Invalid chat stream record");
  }

  const record = value as Record<string, unknown>;
  if (record.type === "text" && typeof record.text === "string") {
    return { type: "text", text: record.text };
  }
  if (
    record.type === "metadata" &&
    Array.isArray(record.parts) &&
    record.parts.every(isGeminiTextPart)
  ) {
    return {
      type: "metadata",
      parts: record.parts.map((part) => ({
        ...(typeof part.text === "string" ? { text: part.text } : {}),
        ...(typeof part.thought === "boolean" ? { thought: part.thought } : {}),
        ...(typeof part.thoughtSignature === "string"
          ? { thoughtSignature: part.thoughtSignature }
          : {}),
      })),
    };
  }

  throw new Error("Invalid chat stream record");
}

export async function readChatStream(
  response: Response,
  onText: (text: string) => void,
): Promise<{ text: string; parts: GeminiTextPart[] }> {
  if (!response.body) throw new Error("Chat response has no body");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";
  let parts: GeminiTextPart[] = [];

  function consume(line: string) {
    if (!line.trim()) return;
    const record = parseRecord(line);
    if (record.type === "text") {
      text += record.text;
      onText(text);
    } else {
      parts = record.parts;
    }
  }

  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });

    let newlineIndex = buffer.indexOf("\n");
    while (newlineIndex >= 0) {
      consume(buffer.slice(0, newlineIndex));
      buffer = buffer.slice(newlineIndex + 1);
      newlineIndex = buffer.indexOf("\n");
    }

    if (done) break;
  }

  consume(buffer);
  return { text, parts };
}
