import { afterEach, describe, expect, it, vi } from "vitest";
import { getAIProvider, isAIEnabled, registerAIProvider, resetAIProvider } from "./index";
import type { AIProvider } from "./types";

const fakeProvider = (available: boolean): AIProvider => ({
  name: "test-double",
  available,
  generateText: async () => ({ ok: true, value: "rewritten" }),
  generateImage: async () => ({ ok: true, value: { url: "data:image/png;base64,x", width: 512, height: 512 } }),
  removeBackground: async () => ({ ok: false, reason: "unavailable" }),
  generateDesign: async () => ({ ok: true, value: "{}" }),
});

afterEach(() => {
  resetAIProvider();
  vi.unstubAllEnvs();
});

describe("AI feature flag", () => {
  it("is disabled without the env flag", () => {
    vi.stubEnv("VITE_AI_ENABLED", "");
    expect(isAIEnabled()).toBe(false);
    expect(getAIProvider()).toBeNull();
  });

  it("stays null when flagged but no provider is registered", () => {
    vi.stubEnv("VITE_AI_ENABLED", "true");
    expect(isAIEnabled()).toBe(true);
    expect(getAIProvider()).toBeNull();
  });

  it("returns the provider only when flagged, registered and available", () => {
    vi.stubEnv("VITE_AI_ENABLED", "true");
    registerAIProvider(fakeProvider(true));
    expect(getAIProvider()?.name).toBe("test-double");
  });

  it("hides unavailable providers even when registered", () => {
    vi.stubEnv("VITE_AI_ENABLED", "true");
    registerAIProvider(fakeProvider(false));
    expect(getAIProvider()).toBeNull();
  });
});
