/**
 * AI registry — the single entry point for magic features. The feature is
 * flag-gated: without VITE_AI_ENABLED *and* a registered provider, callers
 * get null and the UI stays hidden. No provider ships yet — wiring one is a
 * cost decision documented in the project plan.
 */
import type { AIProvider } from "./types";

let registered: AIProvider | null = null;

export function isAIEnabled(): boolean {
  return import.meta.env.VITE_AI_ENABLED === "true";
}

/** Register the active provider — called once by the composition root when configured. */
export function registerAIProvider(provider: AIProvider): void {
  registered = provider;
}

/** The provider when the flag is on and one is registered and available — else null. */
export function getAIProvider(): AIProvider | null {
  if (!isAIEnabled() || !registered?.available) return null;
  return registered;
}

/** Test hook — never called in production paths. */
export function resetAIProvider(): void {
  registered = null;
}

export type { AIProvider, AIResult, MagicWriteRequest, ImageGenRequest, GeneratedImage, DesignGenRequest } from "./types";
