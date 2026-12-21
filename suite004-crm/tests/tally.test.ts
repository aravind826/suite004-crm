import { describe, expect, it } from "vitest";
import { answerText, fetchSubmissions, toIngestPayload, type TallyQuestion, type TallySubmission } from "@/lib/tally";

const questions: TallyQuestion[] = [
  { id: "q1", type: "INPUT_TEXT", title: "Your Name/Company Name" },
  { id: "q2", type: "INPUT_TEXT", title: "Project Name" },
  { id: "q3", type: "MULTIPLE_CHOICE", title: "Project Type" },
  { id: "q4", type: "INPUT_LINK", title: "Raw files link" },
  { id: "q5", type: "INPUT_DATE", title: "Target Delivery Date" },
];

const submission: TallySubmission = {
  id: "Ge2G7Nz",
  formId: "0VMpOj",
  isCompleted: true,
  submittedAt: "2026-12-21T10:13:01.000Z",
  responses: [
    { id: "r1", questionId: "q1", respondentId: "zEXxaBa", answer: "Thrisha - Rilla", formattedAnswer: "Thrisha - Rilla" },
    { id: "r2", questionId: "q2", respondentId: "zEXxaBa", answer: "Rewind teaser", formattedAnswer: "Rewind teaser" },
    { id: "r3", questionId: "q3", respondentId: "zEXxaBa", answer: ["opt-2"], formattedAnswer: "Cinematic Edit" },
    { id: "r4", questionId: "q4", respondentId: "zEXxaBa", answer: "https://drive.google.com/x", formattedAnswer: "https://drive.google.com/x" },
    { id: "r5", questionId: "q5", respondentId: "zEXxaBa", answer: "2026-12-23", formattedAnswer: "23/12/2026" },
    { id: "r6", questionId: "unknown", respondentId: "zEXxaBa", answer: "ignored" },
  ],
};

describe("Tally API → webhook shape", () => {
  it("builds the payload ingest_tally expects, keyed by the submission id", () => {
    const out = toIngestPayload(questions, submission);
    expect(out.source).toBe("api");
    expect(out.data.responseId).toBe("Ge2G7Nz");
    expect(out.data.respondentId).toBe("zEXxaBa");
    expect(out.data.createdAt).toBe("2026-12-21T10:13:01.000Z");
    expect(out.data.fields).toEqual([
      { key: "q1", label: "Your Name/Company Name", type: "INPUT_TEXT", value: "Thrisha - Rilla" },
      { key: "q2", label: "Project Name", type: "INPUT_TEXT", value: "Rewind teaser" },
      { key: "q3", label: "Project Type", type: "MULTIPLE_CHOICE", value: "Cinematic Edit" },
      { key: "q4", label: "Raw files link", type: "INPUT_LINK", value: "https://drive.google.com/x" },
      { key: "q5", label: "Target Delivery Date", type: "INPUT_DATE", value: "2026-12-23" },
    ]);
  });

  it("keeps dates as YYYY-MM-DD even when Tally formats them", () => {
    expect(answerText("INPUT_DATE", "2026-12-23T00:00:00.000Z", "23/12/2026")).toBe("2026-12-23");
  });

  it("treats empty answers as empty", () => {
    expect(answerText("TEXTAREA", "", "")).toBeNull();
    expect(answerText("TEXTAREA", null, null)).toBeNull();
  });
});

describe("fetchSubmissions", () => {
  it("follows pages and sends the API key and date filter", async () => {
    const calls: string[] = [];
    const fake = (async (url: URL, init?: RequestInit) => {
      calls.push(url.toString());
      expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer test-key");
      const page = Number(url.searchParams.get("page"));
      return new Response(
        JSON.stringify({ page, limit: 100, hasMore: page === 1, questions, submissions: [{ ...submission, id: `s${page}` }] }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;
    const since = new Date("2026-12-21T12:00:00Z");
    const out = await fetchSubmissions("0VMpOj", "test-key", since, fake);
    expect(out.submissions.map((s) => s.id)).toEqual(["s1", "s2"]);
    expect(calls[0]).toContain("startDate=2026-12-21T12%3A00%3A00.000Z");
    expect(calls[0]).toContain("filter=completed");
  });

  it("explains a bad key", async () => {
    const fake = (async () => new Response("{}", { status: 401 })) as unknown as typeof fetch;
    await expect(fetchSubmissions("0VMpOj", "bad", undefined, fake)).rejects.toThrow("check TALLY_API_KEY");
  });
});
