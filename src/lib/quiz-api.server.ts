// Assessment API: ported from the original Netlify/Vercel function. All database access is
// server-side with the admin client; the tables have no browser-facing access.
import { createHmac, timingSafeEqual } from "node:crypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Json } from "@/integrations/supabase/types";
import { initialBank, type BankQuestion } from "./question-bank.server";
import { scoreReport, type Answers } from "./quiz-scoring";

export type ApiResult = { status: number; body: unknown };
type Body = Record<string, unknown>;
type J = NonNullable<Json>;
type Candidate = { name: string; email: string; role: string; mode: string } & Record<string, unknown>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const LOOSE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SUBMISSION_COLUMNS = "id,name,email,role,mode,score,time,report,answers,created_at";

const res = (status: number, body: unknown): ApiResult => ({ status, body });

function ok<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data;
}

function list<T>(result: { data: T[] | null; error: { message: string } | null }): T[] {
  return ok(result) ?? [];
}

function secureEqual(expected: unknown, actual: unknown) {
  const a = Buffer.from(String(actual ?? ""));
  const b = Buffer.from(String(expected ?? ""));
  return a.length === b.length && timingSafeEqual(a, b);
}

function sign(expires: number, password: string) {
  return createHmac("sha256", password).update(String(expires)).digest("base64url");
}

function adminOk(token: string) {
  const password = process.env["ADMIN_PASSWORD"];
  const [rawExpiry, signature] = token.split(".");
  const expires = Number(rawExpiry);
  if (!password || !Number.isFinite(expires) || expires <= Date.now() || !signature) return false;
  return secureEqual(sign(expires, password), signature);
}

async function getBank(): Promise<(BankQuestion & { customized: boolean })[]> {
  const rows = list(await supabaseAdmin.from("question_overrides").select("id,payload"));
  const byId = new Map(rows.map((x) => [x.id, x.payload as Partial<BankQuestion>]));
  return initialBank.map((q) => ({ ...q, ...(byId.get(q.id) ?? {}), customized: byId.has(q.id) }));
}

async function getSettings() {
  const settings = ok(
    await supabaseAdmin.from("app_settings").select("pass_threshold,shuffle_choices").eq("id", 1).maybeSingle(),
  );
  return settings ?? { pass_threshold: 75, shuffle_choices: true };
}

function validateBankQuestion(raw: Body | null | undefined, forcedId?: number): BankQuestion | null {
  const id = forcedId ?? Number(raw?.["id"]);
  const part = Number(raw?.["part"]);
  const answer = Number(raw?.["answer"]);
  const prompt = String(raw?.["prompt"] || "").trim();
  const topic = String(raw?.["topic"] || "").trim();
  const explanation = String(raw?.["explanation"] || "").trim();
  const choices = raw?.["choices"];
  if (
    !Number.isInteger(id) || id < 1 || id > 60 ||
    !Number.isInteger(part) || part !== initialBank[id - 1]?.part ||
    !Number.isInteger(answer) || answer < 0 || answer > 3 ||
    !prompt || prompt.length > 2000 ||
    !topic || topic.length > 100 ||
    !explanation || explanation.length > 3000 ||
    !Array.isArray(choices) || choices.length !== 4 ||
    choices.some((x) => typeof x !== "string" || !x.trim() || x.length > 700)
  )
    return null;
  return {
    id,
    part,
    topic,
    difficulty: String(raw?.["difficulty"] || "Applied").slice(0, 40),
    prompt,
    choices: (choices as string[]).map((x) => x.trim()),
    answer,
    explanation,
  };
}

async function upsertQuestions(items: BankQuestion[]) {
  ok(
    await supabaseAdmin.from("question_overrides").upsert(
      items.map((q) => ({ id: q.id, payload: q as unknown as J, updated_at: new Date().toISOString() })),
    ),
  );
}

async function listSubmissions() {
  // Page through every row: a single response is capped.
  const all: unknown[] = [];
  for (let from = 0; ; from += 500) {
    const rows = list(
      await supabaseAdmin
        .from("submissions")
        .select(SUBMISSION_COLUMNS)
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, from + 499),
    );
    all.push(...rows);
    if (rows.length < 500) return all;
  }
}

async function adminRoutes(route: string, method: string, body: Body): Promise<ApiResult> {
  if (route === "admin/submissions/bulk" && method === "POST") {
    const ids = body["ids"];
    if (!Array.isArray(ids) || ids.length < 1 || ids.length > 500 || ids.some((id) => typeof id !== "string" || !LOOSE_UUID.test(id)))
      return res(400, { error: "Select valid submissions to delete." });
    const unique = [...new Set(ids as string[])];
    ok(await supabaseAdmin.from("submissions").delete().in("id", unique));
    return res(200, { ok: true, count: unique.length });
  }
  if (route.startsWith("admin/submissions/") && method === "DELETE") {
    const id = route.split("/")[2] ?? "";
    if (!LOOSE_UUID.test(id)) return res(400, { error: "Invalid submission id." });
    const rows = list(await supabaseAdmin.from("submissions").delete().eq("id", id).select("id"));
    return rows.length ? res(200, { ok: true }) : res(404, { error: "Submission not found." });
  }
  if ((route === "admin/submissions" || route === "admin/export") && method === "GET")
    return res(200, await listSubmissions());
  if (route === "admin/questions" && method === "GET") return res(200, await getBank());
  if (route === "admin/questions/bulk" && method === "POST") {
    const input = body["questions"];
    if (!Array.isArray(input) || input.length < 1 || input.length > 60)
      return res(400, { error: "Provide between 1 and 60 questions." });
    const items = input.map((q) => validateBankQuestion(q as Body));
    const valid = items.filter((q): q is BankQuestion => q !== null);
    if (valid.length !== items.length || new Set(valid.map((q) => q.id)).size !== valid.length)
      return res(400, { error: "Questions need unique slot ids, matching sections, a prompt, four choices, a correct answer, a skill tag, and an explanation." });
    await upsertQuestions(valid);
    return res(200, { ok: true, count: valid.length });
  }
  if (route === "admin/questions/bulk" && method === "DELETE") {
    const ids = body["ids"];
    if (!Array.isArray(ids) || ids.length < 1 || ids.length > 60 || ids.some((id) => !Number.isInteger(id) || id < 1 || id > 60))
      return res(400, { error: "Select one or more valid question slots to reset." });
    const unique = [...new Set(ids as number[])];
    ok(await supabaseAdmin.from("question_overrides").delete().in("id", unique));
    return res(200, { ok: true, count: unique.length });
  }
  if (route.startsWith("admin/questions/") && method === "PUT") {
    const q = validateBankQuestion(body, Number(route.split("/")[2]));
    if (!q) return res(400, { error: "Question text, skill tag, four choices, part, and answer are invalid." });
    await upsertQuestions([q]);
    return res(200, { ok: true });
  }
  if (route === "admin/settings" && method === "GET") return res(200, await getSettings());
  if (route === "admin/settings" && method === "PUT") {
    const threshold = Number(body["pass_threshold"]);
    if (!Number.isInteger(threshold) || threshold < 1 || threshold > 100)
      return res(400, { error: "Pass threshold must be a whole number from 1 to 100." });
    ok(
      await supabaseAdmin
        .from("app_settings")
        .update({ pass_threshold: threshold, shuffle_choices: body["shuffle_choices"] !== false })
        .eq("id", 1),
    );
    return res(200, { ok: true, pass_threshold: threshold });
  }
  return res(404, { error: "Admin route not found." });
}

export async function handleQuizApi(
  method: string,
  rawRoute: string,
  body: Body,
  adminToken: string,
): Promise<ApiResult> {
  const route = rawRoute.replace(/^\/+|\/+$/g, "");

  if (route === "health" && method === "GET") return res(200, { ok: true, database: "postgres" });

  if (route === "admin/login" && method === "POST") {
    const expectedUser = process.env["ADMIN_USER"] || "admin";
    const expectedPassword = process.env["ADMIN_PASSWORD"] || "";
    if (expectedPassword.length < 16)
      return res(503, { error: "Set ADMIN_PASSWORD to a unique password of at least 16 characters before enabling admin login." });
    if (!secureEqual(body["username"], expectedUser) || !secureEqual(body["password"], expectedPassword))
      return res(401, { error: "Invalid username or password." });
    const expires = Date.now() + 8 * 60 * 60 * 1000;
    return res(200, { token: `${expires}.${sign(expires, expectedPassword)}`, expiresIn: 28800 });
  }

  if (route === "settings" && method === "GET") return res(200, await getSettings());

  if (route === "questions" && method === "GET") {
    const questions = await getBank();
    return res(200, questions.map(({ answer: _a, explanation: _e, ...q }) => q));
  }

  if (route.startsWith("practice/") && method === "GET") {
    const [, assessmentId = "", rawId] = route.split("/");
    if (!LOOSE_UUID.test(assessmentId))
      return res(403, { error: "Answer explanations are available only in practice mode." });
    const session = ok(await supabaseAdmin.from("assessments").select("candidate").eq("id", assessmentId).maybeSingle());
    if (!session || (session.candidate as Candidate | null)?.mode !== "practice")
      return res(403, { error: "Answer explanations are available only in practice mode." });
    const id = Number(rawId);
    const q = Number.isInteger(id) ? (await getBank()).find((x) => x.id === id) : undefined;
    if (!q) return res(404, { error: "Question not found." });
    return res(200, { answer: q.answer, explanation: q.explanation });
  }

  if (route === "assessment" && method === "POST") {
    const c = (body["candidate"] || {}) as Record<string, unknown>;
    const name = c["name"], email = c["email"], role = c["role"], mode = c["mode"];
    if (
      !UUID.test(String(body["id"] || "")) ||
      typeof name !== "string" || name.trim().length < 2 || name.trim().length > 120 ||
      typeof email !== "string" || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof role !== "string" || role.trim().length > 80 ||
      (mode !== "assessment" && mode !== "practice")
    )
      return res(400, { error: "Enter a valid name, email, role, session mode, and assessment id." });
    ok(
      await supabaseAdmin.from("assessments").insert({
        id: String(body["id"]),
        candidate: { ...c, name: name.trim(), email: email.trim() } as J,
        answers: {},
        flags: [],
        started_at: new Date().toISOString(),
      }),
    );
    return res(201, { ok: true, id: body["id"] });
  }

  if (route.startsWith("assessment/") && method === "DELETE") {
    const id = route.split("/")[1] ?? "";
    if (!LOOSE_UUID.test(id)) return res(400, { error: "Invalid assessment id." });
    ok(await supabaseAdmin.from("assessments").delete().eq("id", id));
    return res(200, { ok: true });
  }

  if (route.startsWith("assessment/") && method === "PUT") {
    const id = route.split("/")[1] ?? "";
    const session = LOOSE_UUID.test(id)
      ? ok(await supabaseAdmin.from("assessments").select("current_question,candidate,started_at,answers").eq("id", id).maybeSingle())
      : null;
    if (!session) return res(404, { error: "Assessment session not found." });
    const current = Number(body["current"]);
    const answers = (body["answers"] || {}) as Record<string, unknown>;
    const flags = body["flags"] || [];
    const saved = (session.answers || {}) as Answers;
    const mode = (session.candidate as Candidate | null)?.mode;
    if (
      !Number.isInteger(current) || current < 0 || current > 59 ||
      current > Number(session.current_question) + 5 ||
      typeof answers !== "object" || Array.isArray(answers) || !Array.isArray(flags)
    )
      return res(400, { error: "Invalid progress or answers. You can move at most five questions forward." });
    if (
      Object.entries(answers).some(
        ([q, a]) =>
          !/^[1-9]\d?$/.test(q) || Number(q) > 60 ||
          (Number(q) > current + 1 && saved[q] !== a) ||
          !Number.isInteger(a) || (a as number) < 0 || (a as number) > 3,
      ) ||
      flags.some((q) => !Number.isInteger(q) || q < 1 || q > 60)
    )
      return res(400, { error: "Answer or flag data is invalid. Answers must belong to a question you have reached." });
    if (mode === "assessment" && Object.entries(saved).some(([q, a]) => answers[q] !== a))
      return res(409, { error: "An answer is locked after it is saved. Continue to the next question." });
    if (mode === "assessment" && Date.now() - new Date(session.started_at).getTime() > 3600000)
      return res(409, { error: "The assessment time limit has expired." });
    ok(
      await supabaseAdmin
        .from("assessments")
        .update({ answers: answers as J, flags: flags as J, current_question: current, updated_at: new Date().toISOString() })
        .eq("id", id),
    );
    return res(200, { ok: true });
  }

  if (route === "submissions" && method === "POST") {
    const id = String(body["id"] || "");
    const a = LOOSE_UUID.test(id)
      ? ok(await supabaseAdmin.from("assessments").select("id,candidate,started_at,answers").eq("id", id).maybeSingle())
      : null;
    if (!a) return res(404, { error: "Assessment not found or already submitted." });
    const answers = (a.answers || {}) as Answers;
    const candidate = a.candidate as Candidate;
    const settings = await getSettings();
    const report = scoreReport(answers, await getBank(), settings.pass_threshold);
    const elapsed = Math.max(0, Math.floor((Date.now() - new Date(a.started_at).getTime()) / 1000));
    const time = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`;
    ok(
      await supabaseAdmin.from("submissions").insert({
        id,
        name: candidate.name,
        email: candidate.email,
        role: candidate.role,
        mode: candidate.mode,
        score: report.total,
        time,
        report: report as unknown as J,
        answers: answers as J,
      }),
    );
    ok(await supabaseAdmin.from("assessments").delete().eq("id", id));
    return res(201, {
      ok: true,
      report: { qualified: report.qualified, passThreshold: report.passThreshold, total: report.total, pct: report.pct },
      time,
    });
  }

  if (route.startsWith("admin/")) {
    if (!adminOk(adminToken)) return res(401, { error: "Hiring manager token is missing or invalid." });
    return adminRoutes(route, method, body);
  }

  return res(404, { error: "Route not found." });
}
