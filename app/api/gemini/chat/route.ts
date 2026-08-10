import { NextRequest } from "next/server";
import {
  GEMINI_FLASH_MODEL,
  extractGeminiTextParts,
  getGeminiClient,
} from "@/lib/gemini";
import { chatRequestSchema } from "@/lib/api-schemas";
import {
  authorizeAiRequest,
  geminiRequestConfig,
  readJsonBody,
  requestParsingErrorResponse,
} from "@/lib/server/ai-request-guard";
import type { GeminiTextPart } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const access = await authorizeAiRequest();
    if (!access.ok) return access.response;

    const parsed = chatRequestSchema.safeParse(await readJsonBody(req));
    if (!parsed.success) {
      return new Response(
        JSON.stringify({
          error: "Invalid request payload",
          details: parsed.error.issues.map((issue) => issue.message),
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json", ...access.headers },
        },
      );
    }
    const { message, professor, profile, memory, history, apiKey } = parsed.data;

    const client = getGeminiClient(apiKey);

    const systemContext = `You are an AI research advisor helping a graduate school applicant prepare to contact and work with professors.

## Current Professor
- Name: ${professor.name}
- University: ${professor.university}
- Department: ${professor.department}
- Research Areas: ${professor.researchAreas?.join(", ") || "Unknown"}
- Recent Papers: ${professor.recentPapers?.join("; ") || "Unknown"}
- Notes: ${professor.notes || "None"}

## Applicant Profile
- Name: ${profile.name || "Not provided"}
- Field: ${profile.field || "Not provided"}
- Research Interests: ${profile.researchInterests?.join(", ") || "Not provided"}
- Summary: ${profile.summary || "Not provided"}

## Relevant Memory/Context
${memory.length ? memory.map((m) => `- ${m.content}`).join("\n") : "No additional context"}

Help the applicant with questions about this professor, their research, how to approach them, what to discuss, etc. Be specific and actionable.`;

    const chatHistory = history.map((msg) => ({
      role: msg.role === "user" ? "user" : "model",
      parts:
        msg.role === "assistant" && msg.geminiParts?.length
          ? msg.geminiParts
          : [{ text: msg.content }],
    }));

    const result = await client.models.generateContentStream({
      model: GEMINI_FLASH_MODEL,
      contents: [
        ...chatHistory,
        { role: "user", parts: [{ text: message }] },
      ],
      config: {
        ...geminiRequestConfig(),
        systemInstruction: systemContext,
      },
    });

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const parts: GeminiTextPart[] = [];
        try {
          for await (const chunk of result) {
            parts.push(
              ...extractGeminiTextParts(
                chunk.candidates?.[0]?.content?.parts,
              ),
            );
            const text = chunk.text;
            if (text) {
              controller.enqueue(
                encoder.encode(`${JSON.stringify({ type: "text", text })}\n`),
              );
            }
          }
          controller.enqueue(
            encoder.encode(
              `${JSON.stringify({ type: "metadata", parts })}\n`,
            ),
          );
          controller.close();
        } catch (err) {
          controller.error(err);
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-store",
        ...access.headers,
      },
    });
  } catch (error) {
    const parsingResponse = requestParsingErrorResponse(error);
    if (parsingResponse) return parsingResponse;
    console.error("Chat error:", error);
    return new Response(
      JSON.stringify({ error: "Chat failed" }),
      {
        status: error instanceof DOMException && error.name === "TimeoutError" ? 504 : 502,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
}
