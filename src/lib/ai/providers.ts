import "server-only";
import { openai } from "@ai-sdk/openai";
import { google } from "@ai-sdk/google";
import type { LanguageModel } from "ai";
import type { AiProvider, GetModelOptions } from "./types";
import { ApiError } from "@/lib/errors/api-error";

const DEFAULT_OPENAI_MODEL = "gpt-5.6-luna";
const DEFAULT_GOOGLE_MODEL = "gemini-3.5-flash";

// Resolves a LanguageModel instance based on provider and model name
export function getLanguageModel(options?: GetModelOptions): LanguageModel {
  if (options?.model && typeof options.model === "object" && "specificationVersion" in options.model) {
    return options.model;
  }

  const provider: AiProvider =
    options?.provider ||
    (process.env.LLM_PROVIDER as AiProvider) ||
    "openai";

  if (provider === "openai") {
    const modelName =
      (typeof options?.model === "string" ? options.model : undefined) ||
      process.env.OPENAI_MODEL ||
      DEFAULT_OPENAI_MODEL;
    return openai(modelName) as unknown as LanguageModel;
  }

  if (provider === "google") {
    const modelName =
      (typeof options?.model === "string" ? options.model : undefined) ||
      process.env.GOOGLE_MODEL ||
      DEFAULT_GOOGLE_MODEL;
    return google(modelName) as unknown as LanguageModel;
  }

  throw new ApiError({
    status: 400,
    title: "Unsupported AI Provider",
    detail: `Provider '${provider}' is not supported. Supported providers are 'openai', 'google'.`,
    type: "urn:hireflow:error:ai:unsupported-provider",
  });
}
