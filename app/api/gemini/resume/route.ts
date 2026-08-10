import { NextRequest, NextResponse } from "next/server";
import {
  GEMINI_FLASH_MODEL,
  getGeminiClient,
  parseGeminiJson,
} from "@/lib/gemini";
import { resumeResponseSchema } from "@/lib/api-schemas";
import { RESUME_JSON_SCHEMA } from "@/lib/gemini-json-schemas";
import { MAX_RESUME_SIZE_BYTES } from "@/lib/constants";
import {
  PayloadTooLargeError,
  authorizeAiRequest,
  geminiRequestConfig,
  readBodyBytes,
  requestParsingErrorResponse,
} from "@/lib/server/ai-request-guard";

const MAX_RESUME_REQUEST_BYTES = MAX_RESUME_SIZE_BYTES + 512 * 1024;

export async function POST(req: NextRequest) {
  try {
    const access = await authorizeAiRequest();
    if (!access.ok) return access.response;

    const requestBytes = await readBodyBytes(req, MAX_RESUME_REQUEST_BYTES);
    let formData: FormData;
    try {
      formData = await new Request(req.url, {
        method: req.method,
        headers: req.headers,
        body: requestBytes,
      }).formData();
    } catch {
      return NextResponse.json(
        { error: "Request must contain valid multipart form data." },
        { status: 400, headers: access.headers },
      );
    }
    const file = formData.get("file") as File | null;
    const rawApiKey = formData.get("apiKey");
    const apiKey = typeof rawApiKey === "string" ? rawApiKey.trim() : "";

    if (!apiKey || apiKey.length > 256) {
      return NextResponse.json(
        { error: "A valid API key is required. Set it in Settings." },
        { status: 400, headers: access.headers },
      );
    }

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400, headers: access.headers });
    }

    if (file.size > MAX_RESUME_SIZE_BYTES) {
      throw new PayloadTooLargeError("Resume is too large. Maximum size is 10 MB.");
    }

    if (file.type && file.type !== "application/pdf") {
      return NextResponse.json({ error: "Only PDF files are supported for resume parsing." }, { status: 400, headers: access.headers });
    }

    const bytes = await file.arrayBuffer();
    const signature = new TextDecoder().decode(new Uint8Array(bytes).slice(0, 5));
    if (signature !== "%PDF-") {
      return NextResponse.json(
        { error: "The uploaded file is not a valid PDF." },
        { status: 400, headers: access.headers },
      );
    }
    const base64 = Buffer.from(bytes).toString("base64");

    const client = getGeminiClient(apiKey);

    const result = await client.models.generateContent({
      model: GEMINI_FLASH_MODEL,
      contents: [
        {
          inlineData: {
            mimeType: file.type || "application/pdf",
            data: base64,
          },
        },
        {
          text: `Parse this resume/CV and extract structured information. Return ONLY a valid JSON object:
{
  "name": "Full name",
  "email": "Email address",
  "university": "Current or most recent university",
  "degree": "Current or highest degree",
  "field": "Field of study",
  "gpa": "GPA if mentioned",
  "researchInterests": ["interest1", "interest2"],
  "skills": ["skill1", "skill2"],
  "publications": ["publication1", "publication2"],
  "workExperience": "Brief summary of relevant work experience",
  "summary": "2-3 sentence professional summary"
}

Return ONLY the JSON object, no markdown formatting.`,
        },
      ],
      config: {
        ...geminiRequestConfig(),
        responseMimeType: "application/json",
        responseJsonSchema: RESUME_JSON_SCHEMA,
      },
    });

    const parsed = parseGeminiJson(result, resumeResponseSchema);
    return NextResponse.json(parsed, { headers: access.headers });
  } catch (error) {
    const parsingResponse = requestParsingErrorResponse(error);
    if (parsingResponse) return parsingResponse;
    console.error("Resume parse error:", error);
    return NextResponse.json(
      { error: "Resume parsing failed" },
      { status: error instanceof DOMException && error.name === "TimeoutError" ? 504 : 502 }
    );
  }
}
