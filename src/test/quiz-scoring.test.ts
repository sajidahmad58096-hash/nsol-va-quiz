import { describe, expect, it } from "vitest";
import { scoreReport, QUIZ_PARTS, type ScoredQuestion } from "@/lib/quiz-scoring";

const bank: ScoredQuestion[] = [];
QUIZ_PARTS.forEach((p, part) => {
  for (let i = 0; i < p.count; i++)
    bank.push({ id: bank.length + 1, part, topic: "t", prompt: "p", choices: ["a", "b", "c", "d"], answer: 1, explanation: "e" });
});
const firstCorrect = (n: number) => Object.fromEntries(bank.slice(0, n).map((q) => [String(q.id), 1]));

describe("assessment scoring", () => {
  it("passes at 45 of 60 with the default 75% threshold", () => {
    const r = scoreReport(firstCorrect(45), bank);
    expect(r.total).toBe(45);
    expect(r.pct).toBe(75);
    expect(r.qualified).toBe(true);
  });
  it("fails at 44 of 60 and counts unanswered as incorrect", () => {
    const r = scoreReport(firstCorrect(44), bank);
    expect(r.total).toBe(44);
    expect(r.qualified).toBe(false);
  });
  it("uses the hiring team's threshold when set", () => {
    expect(scoreReport(firstCorrect(45), bank, 80).qualified).toBe(false);
  });
});
