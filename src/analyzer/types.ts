export interface LinkAnalysisInput {
  id: number;
  url: string;
  telegramText: string | null;
  title: string | null;
  description: string | null;
  author: string | null;
}

export interface LinkAnalysisResult {
  summary: string;
  detailedSummary: string;
  category: string;
  tags: string[];
  actionItems: string[];
  score: number;
  language: string;
  contentType: string;
  rawResponse: unknown;
}

export interface AnalysisProvider {
  readonly model: string;
  analyze(input: LinkAnalysisInput): Promise<LinkAnalysisResult>;
}
