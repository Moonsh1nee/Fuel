import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { resolveProvider, getEstimator } from "./estimator-factory";

describe("resolveProvider", () => {
  it("prefers Polza when both keys are present", () => {
    expect(resolveProvider({ POLZA_API_KEY: "p", ANTHROPIC_API_KEY: "a" } as NodeJS.ProcessEnv)).toBe("polza");
  });

  it("falls back to Anthropic", () => {
    expect(resolveProvider({ ANTHROPIC_API_KEY: "a" } as NodeJS.ProcessEnv)).toBe("anthropic");
  });

  it("returns null when nothing is configured", () => {
    expect(resolveProvider({} as NodeJS.ProcessEnv)).toBeNull();
  });
});

describe("getEstimator", () => {
  let polzaKey: string | undefined;
  let anthropicKey: string | undefined;

  beforeEach(() => {
    polzaKey = process.env.POLZA_API_KEY;
    anthropicKey = process.env.ANTHROPIC_API_KEY;
    delete process.env.POLZA_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
  });

  afterEach(() => {
    if (polzaKey === undefined) delete process.env.POLZA_API_KEY;
    else process.env.POLZA_API_KEY = polzaKey;
    if (anthropicKey === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = anthropicKey;
  });

  it("throws AI_NOT_CONFIGURED when no key is present", () => {
    expect(() => getEstimator()).toThrow("AI_NOT_CONFIGURED");
  });

  it("builds a Polza estimator when its key is set", () => {
    process.env.POLZA_API_KEY = "test-key";
    expect(typeof getEstimator().estimateMeal).toBe("function");
  });

  it("builds an Anthropic estimator when only that key is set", () => {
    process.env.ANTHROPIC_API_KEY = "test-key";
    expect(typeof getEstimator().estimateMeal).toBe("function");
  });
});
