import { describe, expect, it } from "vitest";
import { hasReached, sessionOrder, shuffledOrder } from "@/lib/quiz-order";

const ids = Array.from({ length: 60 }, (_, i) => i + 1);

describe("question order", () => {
  it("shuffles all 60 questions without losing or repeating any", () => {
    const order = shuffledOrder(ids);
    expect([...order].sort((a, b) => a - b)).toEqual(ids);
    expect(order).not.toEqual(ids);
  });
  it("gives candidates different orders", () => {
    expect(shuffledOrder(ids)).not.toEqual(shuffledOrder(ids));
  });
  it("counts a question as reached by its place in the candidate's order, not its number", () => {
    const order = [42, 7, 13, ...ids.filter((x) => ![42, 7, 13].includes(x))];
    expect(hasReached(order, 42, 0)).toBe(true);
    expect(hasReached(order, 13, 1)).toBe(false);
    expect(hasReached(order, 13, 2)).toBe(true);
    expect(hasReached(order, 1, 2)).toBe(false);
  });
  it("falls back to 1..60 when no valid order was stored", () => {
    expect(sessionOrder(undefined)).toEqual(ids);
    expect(sessionOrder([1, 1, 2])).toEqual(ids);
  });
});
