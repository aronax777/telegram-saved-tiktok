import type { AnalysisProvider, LinkAnalysisResult } from "./types.js";

export class OpenAiCompatibleProvider implements AnalysisProvider {
  readonly model = "not-configured";

  async analyze(): Promise<LinkAnalysisResult> {
    throw new Error("OpenAI-compatible provider is reserved for a future version and is not wired in v1");
  }
}
