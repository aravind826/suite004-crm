// Tally API client + converter to the webhook payload shape that ingest_tally() understands.
// API docs: GET https://api.tally.so/forms/{formId}/submissions (Bearer API key, paginated).

export interface TallyQuestion {
  id: string;
  type: string;
  title: string;
}

export interface TallyResponse {
  id: string;
  questionId: string;
  respondentId: string;
  submissionId?: string | null;
  answer: unknown;
  formattedAnswer?: string | null;
}

export interface TallySubmission {
  id: string;
  formId: string;
  isCompleted: boolean;
  submittedAt: string;
  responses: TallyResponse[];
}

interface TallyPage {
  page: number;
  limit: number;
  hasMore: boolean;
  questions: TallyQuestion[];
  submissions: TallySubmission[];
}

export interface IngestPayload {
  source: "api";
  eventType: "FORM_RESPONSE";
  data: {
    responseId: string;
    submissionId: string;
    respondentId: string | null;
    formId: string;
    createdAt: string;
    fields: { key: string; label: string; type: string; value: string | null }[];
  };
}

const API = "https://api.tally.so";

/** Fetch every completed submission submitted on or after `since` (all pages). */
export async function fetchSubmissions(
  formId: string,
  apiKey: string,
  since?: Date,
  fetchImpl: typeof fetch = fetch,
): Promise<{ questions: TallyQuestion[]; submissions: TallySubmission[] }> {
  const questions = new Map<string, TallyQuestion>();
  const submissions: TallySubmission[] = [];
  for (let page = 1; page <= 50; page++) {
    const url = new URL(`${API}/forms/${encodeURIComponent(formId)}/submissions`);
    url.searchParams.set("page", String(page));
    url.searchParams.set("limit", "100");
    url.searchParams.set("filter", "completed");
    if (since) url.searchParams.set("startDate", since.toISOString());
    const res = await fetchImpl(url, { headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" } });
    if (!res.ok) {
      const hint = res.status === 401 ? " (check TALLY_API_KEY)" : res.status === 404 ? " (check TALLY_FORM_ID)" : "";
      throw new Error(`Tally API ${res.status}${hint}`);
    }
    const body = (await res.json()) as TallyPage;
    for (const q of body.questions ?? []) questions.set(q.id, q);
    submissions.push(...(body.submissions ?? []));
    if (!body.hasMore) break;
  }
  return { questions: [...questions.values()], submissions };
}

/** Text value of one API answer, matching what the webhook sends for the same question. */
export function answerText(type: string, answer: unknown, formatted?: string | null): string | null {
  if (answer === null || answer === undefined || answer === "") return formatted?.trim() || null;
  if (type === "INPUT_DATE" && typeof answer === "string") {
    const m = answer.match(/^\d{4}-\d{2}-\d{2}/);
    if (m) return m[0];
  }
  if (formatted && formatted.trim()) return formatted.trim();
  if (typeof answer === "string") return answer.trim() || null;
  if (typeof answer === "number" || typeof answer === "boolean") return String(answer);
  if (Array.isArray(answer)) {
    const parts = answer.map((a) =>
      typeof a === "string" ? a : a && typeof a === "object" && "url" in a ? String((a as { url: unknown }).url) : JSON.stringify(a),
    );
    return parts.join(", ") || null;
  }
  return JSON.stringify(answer);
}

/** Convert one API submission into the webhook payload shape. */
export function toIngestPayload(questions: TallyQuestion[], s: TallySubmission): IngestPayload {
  const byId = new Map(questions.map((q) => [q.id, q]));
  const fields = s.responses
    .map((r) => {
      const q = byId.get(r.questionId);
      if (!q) return null;
      return { key: q.id, label: q.title, type: q.type, value: answerText(q.type, r.answer, r.formattedAnswer) };
    })
    .filter((f): f is NonNullable<typeof f> => f !== null);
  return {
    source: "api",
    eventType: "FORM_RESPONSE",
    data: {
      responseId: s.id,
      submissionId: s.id,
      respondentId: s.responses[0]?.respondentId ?? null,
      formId: s.formId,
      createdAt: s.submittedAt,
      fields,
    },
  };
}
