import { NextRequest, NextResponse } from "next/server";
import {
  GEMINI_FLASH_MODEL,
  extractGroundingSources,
  getGeminiClient,
  parseGeminiJson,
} from "@/lib/gemini";
import { lookupRequestSchema, lookupResponseSchema } from "@/lib/api-schemas";
import { LOOKUP_JSON_SCHEMA } from "@/lib/gemini-json-schemas";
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

    const parsedRequest = lookupRequestSchema.safeParse(await readJsonBody(req));
    if (!parsedRequest.success) {
      return NextResponse.json(
        {
          error: "Invalid request payload",
          details: parsedRequest.error.issues.map((issue) => issue.message),
        },
        { status: 400, headers: access.headers },
      );
    }
    const { query, apiKey } = parsedRequest.data;

    const client = getGeminiClient(apiKey);

    const prompt = `You are a research assistant helping find information about a professor for graduate school applications.

Search for the professor: "${query}"

Return ONLY a valid JSON object with the following fields (use empty string or empty array if unknown):
{
  "name": "Full name with title",
  "email": "Email address",
  "university": "University name",
  "department": "Department name",
  "country": "Country",
  "researchAreas": ["area1", "area2"],
  "recentPapers": ["paper title 1", "paper title 2"],
  "websiteUrl": "Faculty page URL",
  "scholarUrl": "Google Scholar profile URL",
  "hiringStatus": "unknown",
  "notes": "Brief summary of their research focus"
}

    Return ONLY the JSON object, no markdown formatting, no code blocks, no additional text.`;

    const result = await client.models.generateContent({
      model: GEMINI_FLASH_MODEL,
      contents: prompt,
      config: {
        ...geminiRequestConfig(),
        tools: [{ googleSearch: {} }],
        responseMimeType: "application/json",
        responseJsonSchema: LOOKUP_JSON_SCHEMA,
      },
    });
    const parsedResponse = parseGeminiJson(result, lookupResponseSchema);
    return NextResponse.json(
      { ...parsedResponse, sources: extractGroundingSources(result) },
      { headers: access.headers },
    );
  } catch (error) {
    const parsingResponse = requestParsingErrorResponse(error);
    if (parsingResponse) return parsingResponse;
    console.error("Lookup error:", error);
    return NextResponse.json(
      { error: "Lookup failed" },
      { status: error instanceof DOMException && error.name === "TimeoutError" ? 504 : 502 }
    );
  }
}
