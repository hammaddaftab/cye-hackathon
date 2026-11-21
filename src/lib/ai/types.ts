import type { LanguageModel } from "ai";

export type AiProvider = "openai" | "google";
// Valid runtime options for LLM_PROVIDER
export const VALID_AI_PROVIDERS = ["openai", "google"] as const;

export interface GetModelOptions {
  provider?: AiProvider;
  model?: string | LanguageModel;
}


