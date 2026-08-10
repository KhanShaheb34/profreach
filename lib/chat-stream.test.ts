import { describe, expect, it, vi } from "vitest";
import { readChatStream } from "./chat-stream";

describe("readChatStream", () => {
  it("parses split NDJSON records and returns signature-bearing parts", async () => {
    const encoder = new TextEncoder();
    const chunks = [
      '{"type":"text","text":"Useful',
      ' answer"}\n{"type":"metadata","parts":[{"text":"Useful answer"},',
      '{"text":"","thoughtSignature":"opaque"}]}\n',
    ];
    const response = new Response(
      new ReadableStream({
        start(controller) {
          for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
          controller.close();
        },
      }),
    );
    const onText = vi.fn();

    const result = await readChatStream(response, onText);

    expect(onText).toHaveBeenLastCalledWith("Useful answer");
    expect(result).toEqual({
      text: "Useful answer",
      parts: [
        { text: "Useful answer" },
        { text: "", thoughtSignature: "opaque" },
      ],
    });
  });
});
