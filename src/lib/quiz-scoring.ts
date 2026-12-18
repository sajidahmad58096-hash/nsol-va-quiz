export const QUIZ_PARTS = [
  { name: "Transaction Coordination & Documentation", count: 15, pass: 11 },
  { name: "Property Management & Tenant Operations", count: 10, pass: 7 },
  { name: "MLS Listing Management & Compliance", count: 7, pass: 5 },
  { name: "CRM Management & Lead Generation", count: 7, pass: 5 },
  { name: "Appointment, Calendar & Email Management", count: 6, pass: 5 },
  { name: "Social Media, Content & Paid Ads", count: 6, pass: 5 },
  { name: "Bookkeeping & Financial Admin", count: 5, pass: 4 },
  { name: "Website, Tech & E-commerce Ops", count: 4, pass: 3 },
] as const;

export type ScoredQuestion = {
  id: number;
  part: number;
  topic: string;
  prompt: string;
  choices: string[];
  answer: number;
  explanation: string;
};

export type Answers = Record<string, number>;

export function scoreReport(answers: Answers, bank: ScoredQuestion[], threshold = 75) {
  const breakdown = QUIZ_PARTS.map((part, i) => {
    const qs = bank.filter((q) => q.part === i);
    return {
      part: part.name as string,
      correct: qs.filter((q) => Number(answers[String(q.id)]) === q.answer).length,
      total: qs.length,
      pass: part.pass as number,
    };
  });
  const at = (i: number) => breakdown[i] ?? { part: "", correct: 0, total: 0, pass: 0 };
  const total = breakdown.reduce((a, x) => a + x.correct, 0);
  const pct = Math.round((total / 60) * 100);
  const cluster = (a: number, b: number, bar: number, label: string) => ({
    label,
    score: at(a).correct + at(b).correct,
    total: at(a).total + at(b).total,
    pass: bar,
    passed: at(a).correct + at(b).correct >= bar,
  });
  return {
    total,
    pct,
    qualified: pct >= threshold,
    passThreshold: threshold,
    tier:
      pct >= 85
        ? "Senior / Autonomous"
        : pct >= threshold
          ? "Qualified / Standard SOP Onboarding"
          : pct >= 60
            ? "Conditional / Targeted Coaching"
            : "Not Ready Yet",
    breakdown,
    clusters: [
      { label: "Transaction Coordination", score: at(0).correct, total: 15, pass: 11, passed: at(0).correct >= 11 },
      { label: "Property Management", score: at(1).correct, total: 10, pass: 7, passed: at(1).correct >= 7 },
      cluster(2, 3, 10, "MLS + CRM"),
      cluster(4, 5, 9, "Calendar + Marketing"),
      cluster(6, 7, 6, "Finance + Tech"),
    ],
    review: bank.map((q) => ({
      id: q.id,
      part: q.part,
      topic: q.topic,
      prompt: q.prompt,
      choices: q.choices,
      correct: q.answer,
      selected: answers[String(q.id)] ?? null,
      explanation: q.explanation,
    })),
  };
}
