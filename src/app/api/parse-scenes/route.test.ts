// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

const create = vi.fn();
vi.mock("groq-sdk", async (importOriginal) => {
  const real = (await importOriginal()) as {
    default: { APIError: unknown; RateLimitError: unknown };
  };
  class FakeGroq {
    static APIError = real.default.APIError;
    static RateLimitError = real.default.RateLimitError;
    chat = { completions: { create } };
  }
  return { default: FakeGroq };
});

const post = async (body: unknown) => {
  const { POST } = await import("./route");
  return POST(
    new Request("http://x/api/parse-scenes", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  );
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  create.mockReset();
});

describe("POST /api/parse-scenes", () => {
  it("answers 503 without GROQ_API_KEY, so the browser uses its own parser", async () => {
    vi.stubEnv("GROQ_API_KEY", "");
    expect((await post({ text: "1 A 08:00" })).status).toBe(503);
    expect(create).not.toHaveBeenCalled();
  });

  it("rejects empty and oversized input before calling the model", async () => {
    vi.stubEnv("GROQ_API_KEY", "test-key");
    expect((await post({ text: "  " })).status).toBe(400);
    expect((await post({ text: "x".repeat(7000) })).status).toBe(413);
    expect(create).not.toHaveBeenCalled();
  });

  it("asks for strict JSON and returns only scenes with valid times", async () => {
    vi.stubEnv("GROQ_API_KEY", "test-key");
    create.mockResolvedValue({
      choices: [
        {
          message: {
            content: JSON.stringify({
              scenes: [
                {
                  number: "9",
                  description: "EXT. Harbour wall",
                  time: "15:00",
                },
                { number: "10", description: "INT. Bus", time: "later" },
              ],
              unreadable: ["??"],
            }),
          },
        },
      ],
    });
    const res = await post({
      text: "Sc 9 Harbour wall 3pm\nSc 10 Bus later\n??",
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      scenes: [
        { number: "9", description: "EXT. Harbour wall", time: "15:00" },
      ],
      skipped: ["10 INT. Bus", "??"],
    });
    const req = create.mock.calls[0][0];
    expect(req.response_format.type).toBe("json_schema");
    expect(req.response_format.json_schema.strict).toBe(true);
  });

  it("answers 502 when the model returns the wrong shape", async () => {
    vi.stubEnv("GROQ_API_KEY", "test-key");
    create.mockResolvedValue({
      choices: [{ message: { content: '{"oops":true}' } }],
    });
    expect((await post({ text: "1 A 08:00" })).status).toBe(502);
  });
});
