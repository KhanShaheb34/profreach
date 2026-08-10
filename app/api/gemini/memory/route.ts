import { NextRequest, NextResponse } from "next/server";
import {
  GEMINI_FLASH_MODEL,
  getGeminiClient,
  parseGeminiJson,
} from "@/lib/gemini";
import { memoryRequestSchema, memoryResponseSchema } from "@/lib/api-schemas";
import { MEMORY_JSON_SCHEMA } from "@/lib/gemini-json-schemas";
import {
  authorizeAiRequest,
  geminiRequestConfig,
  readJsonBody,
  requestParsingErrorResponse,
} from "@/lib/server/ai-request-guard";

export async function POST(req: NextRequest) {
  try {
    const access = await authorizeAiRequest();
    if (!access.ok) return access.response;

    const parsedRequest = memoryRequestSchema.safeParse(await readJsonBody(req));
    if (!parsedRequest.success) {
      return NextResponse.json({ memories: [] }, { status: 400, headers: access.headers });
    }
    const { userMessage, assistantMessage, professorName, apiKey } = parsedRequest.data;

    if (!apiKey) {
      return NextResponse.json({ memories: [] }, { headers: access.headers });
    }

    const client = getGeminiClient(apiKey);

    const prompt = `Analyze this conversation exchange between a grad school applicant and an AI advisor about Professor ${professorName}.

User: ${userMessage}
Assistant: ${assistantMessage}

Extract any important facts, insights, or action items that would be useful to remember for future reference. Focus on:
- Specific research topics or paper discussions
- Key strategies or approaches discussed
- Important deadlines or timing information
- Personal connections or mutual interests discovered

If there's nothing worth remembering, return an empty array.

Return ONLY a JSON array of strings, each being a concise memory item:
["memory item 1", "memory item 2"]

    Return ONLY the JSON array, no markdown formatting.`;

    const result = await client.models.generateContent({
      model: GEMINI_FLASH_MODEL,
      contents: prompt,
      config: {
        ...geminiRequestConfig(),
        responseMimeType: "application/json",
        responseJsonSchema: MEMORY_JSON_SCHEMA,
      },
    });
    const memories = parseGeminiJson(result, memoryResponseSchema);
    return NextResponse.json(
      { memories: memories.filter((memory) => memory.trim()) },
      { headers: access.headers },
    );
  } catch (error) {
    const parsingResponse = requestParsingErrorResponse(error);
    if (parsingResponse) return parsingResponse;
    console.error("Memory extraction error:", error);
    return NextResponse.json({ memories: [] }, { status: 502 });
  }
}
