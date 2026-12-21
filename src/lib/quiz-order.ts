// Per-candidate question order. The server picks it when an attempt starts and checks saved
// answers against it, so "questions you have reached" follows the order the candidate sees.
export const QUESTION_COUNT = 60;

export function shuffledOrder(ids: number[], random: () => number = Math.random): number[] {
  const order = [...ids];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const a = order[i];
    const b = order[j];
    if (a === undefined || b === undefined) continue;
    order[i] = b;
    order[j] = a;
  }
  return order;
}

/** The stored order when it is a full permutation of 1..60, otherwise the original 1..60. */
export function sessionOrder(stored: unknown): number[] {
  if (
    Array.isArray(stored) &&
    stored.length === QUESTION_COUNT &&
    new Set(stored).size === QUESTION_COUNT &&
    stored.every((x) => Number.isInteger(x) && x >= 1 && x <= QUESTION_COUNT)
  )
    return stored as number[];
  return Array.from({ length: QUESTION_COUNT }, (_, i) => i + 1);
}

/** True when the question sits at or before the candidate's current position (0-based). */
export function hasReached(order: number[], questionId: number, current: number): boolean {
  const position = order.indexOf(questionId);
  return position >= 0 && position <= current;
}
