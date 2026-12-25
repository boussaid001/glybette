/**
 * The AI provider contract. Every magic feature funnels through this
 * interface so implementations (OpenAI, Stability, local models, a test
 * double) are interchangeable without touching the editor. Providers are
 * stateless — authentication and rate limiting live inside implementations.
 */

/** Discriminated result — callers handle unavailability explicitly. */
export type AIResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly reason: "unavailable" | "rate-limited" | "error"; readonly message?: string };

export type MagicWriteRequest = {
  /** The instruction — "make this punchier", "continue this paragraph". */
  readonly prompt: string;
  /** Surrounding text for context-aware rewrites. */
  readonly context?: string;
  readonly maxTokens?: number;
};

export type ImageGenRequest = {
  readonly prompt: string;
  readonly width?: number;
  readonly height?: number;
  readonly style?: "photo" | "illustration" | "auto";
};

export type GeneratedImage = {
  /** Ready-to-use source — data URL or fetchable http URL. */
  readonly url: string;
  readonly width: number;
  readonly height: number;
};

export type DesignGenRequest = {
  readonly prompt: string;
  readonly width: number;
  readonly height: number;
  readonly pageCount?: number;
};

export interface AIProvider {
  readonly name: string;
  /** Whether the provider is configured (keys present, endpoint reachable). */
  readonly available: boolean;
  /** Magic write — rewrite, expand or continue text. */
  generateText(req: MagicWriteRequest): Promise<AIResult<string>>;
  /** Text-to-image — lands in the uploads library. */
  generateImage(req: ImageGenRequest): Promise<AIResult<GeneratedImage>>;
  /** Background removal — image in, transparent image out. */
  removeBackground(imageUrl: string): Promise<AIResult<GeneratedImage>>;
  /** Magic design — prompt to a full deck payload (document-json string). */
  generateDesign(req: DesignGenRequest): Promise<AIResult<string>>;
}
