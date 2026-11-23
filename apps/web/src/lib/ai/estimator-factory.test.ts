import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { getEstimator } from "./estimator-factory";

describe("getEstimator", () => {
  let originalKey: string | undefined;

  beforeEach(() => {
    originalKey = process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
  });

  afterEach(() => {
    if (originalKey === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = originalKey;
  });

  it("throws AI_NOT_CONFIGURED when no key is present", () => {
    expect(() => getEstimator()).toThrow("AI_NOT_CONFIGURED");
  });

  it("returns a callable estimator when a key is present", () => {
    process.env.ANTHROPIC_API_KEY = "test-key";
    const estimator = getEstimator();
    expect(typeof estimator.estimateMeal).toBe("function");
  });
});
