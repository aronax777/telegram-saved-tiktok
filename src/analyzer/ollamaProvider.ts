import type { AppConfig } from "../config.js";
import { buildUserPrompt, systemPrompt } from "./prompts.js";
import type { AnalysisProvider, LinkAnalysisInput, LinkAnalysisResult } from "./types.js";

export class AnalysisProviderError extends Error {
  constructor(message: string, readonly rawResponse?: unknown) {
    super(message);
    this.name = "AnalysisProviderError";
  }
}

interface OllamaChatResponse {
  message?: {
    content?: string;
  };
  response?: string;
}

const analysisJsonSchema = {
  type: "object",
  properties: {
    summary: { type: "string" },
    detailedSummary: { type: "string" },
    category: { type: "string" },
    tags: {
      type: "array",
      items: { type: "string" }
    },
    actionItems: {
      type: "array",
      items: { type: "string" }
    },
    score: {
      type: "integer",
      minimum: 1,
      maximum: 10
    },
    language: {
      type: "string",
      enum: ["uk", "ru", "en", "unknown"]
    },
    contentType: {
      type: "string",
      enum: ["tutorial", "opinion", "tool_review", "news", "idea", "unknown"]
    }
  },
  required: ["summary", "detailedSummary", "category", "tags", "actionItems", "score", "language", "contentType"],
  additionalProperties: false
};

function requireString(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`AI response field "${field}" must be a non-empty string`);
  }

  return value;
}

function requireStringArray(value: unknown, field: string): string[] {
  if (!Array.isArray(value) || !value.every((item) => typeof item === "string")) {
    throw new Error(`AI response field "${field}" must be an array of strings`);
  }

  return value;
}

function clampScore(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number.parseInt(String(value), 10);
  if (!Number.isFinite(parsed)) {
    throw new Error("AI response field \"score\" must be numeric");
  }

  return Math.min(Math.max(Math.round(parsed), 1), 10);
}

function parseJsonObject(content: string): Record<string, unknown> {
  const parsed = JSON.parse(extractJsonObject(content)) as unknown;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("AI response must be a JSON object");
  }

  return parsed as Record<string, unknown>;
}

function extractJsonObject(content: string): string {
  const trimmed = content.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    return trimmed;
  }

  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start >= 0 && end > start) {
    return trimmed.slice(start, end + 1);
  }

  return trimmed;
}

function inferLanguage(input: LinkAnalysisInput): string {
  const source = `${input.title ?? ""} ${input.description ?? ""} ${input.telegramText ?? ""}`;
  if (/[іїєґІЇЄҐ]/.test(source)) {
    return "uk";
  }

  if (/[а-яёА-ЯЁ]/.test(source)) {
    return "ru";
  }

  if (/[a-z]/i.test(source)) {
    return "en";
  }

  return "unknown";
}

function inferContentType(input: LinkAnalysisInput): string {
  const source = `${input.title ?? ""} ${input.description ?? ""}`.toLowerCase();
  if (/(гайд|guide|how to|як |tutorial|покрок|навч|науч)/i.test(source)) {
    return "tutorial";
  }

  if (/(огляд|review|тест|порівнян|сравнен)/i.test(source)) {
    return "tool_review";
  }

  if (/(новин|news|запуст|announc|анонс)/i.test(source)) {
    return "news";
  }

  if (/(ідея|idea|концепт)/i.test(source)) {
    return "idea";
  }

  return "opinion";
}

function inferCategory(input: LinkAnalysisInput): string {
  const source = `${input.title ?? ""} ${input.description ?? ""}`.toLowerCase();
  if (/(claude|vercel|agent browser|нейро|нейромереж|штучн|ш[іi]|ai|gemini|veo|ollama|openai|prompt|промпт)/i.test(source)) {
    return "Штучний інтелект";
  }

  if (/(бізнес|business|процес|productivity|продуктивн|автоматизац)/i.test(source)) {
    return "Бізнес-процеси";
  }

  if (/(маркетинг|контент|перегляд|відео|reels|tiktok)/i.test(source)) {
    return "Контент і маркетинг";
  }

  return "Ідеї";
}

function extractTags(input: LinkAnalysisInput): string[] {
  const source = `${input.title ?? ""} ${input.description ?? ""}`;
  const candidates = [
    "Claude",
    "Vercel",
    "Agent Browser",
    "Gemini",
    "Veo",
    "Google",
    "AI",
    "автоматизація",
    "бізнес-процеси",
    "контент",
    "продуктивність"
  ];
  const tags = candidates.filter((tag) => source.toLowerCase().includes(tag.toLowerCase()));

  return tags.length > 0 ? tags.slice(0, 7) : [inferCategory(input)];
}

function fallbackAnalysis(input: LinkAnalysisInput, rawResponse: unknown): LinkAnalysisResult {
  const title = input.title?.trim();
  const author = input.author?.trim();
  const topic = title ? `«${title.replaceAll("\"", "'")}»` : "збережене TikTok-посилання";
  const authorText = author ? ` Автор: ${author}.` : "";
  const hasMetadata = Boolean(title || input.description || author);

  return {
    summary: hasMetadata
      ? `Збережено TikTok про ${topic}.${authorText}`
      : "Недостатньо метаданих для змістовного резюме.",
    detailedSummary: hasMetadata
      ? `Автоматичний JSON-відповідь моделі була невалідною, тому запис класифіковано за доступними метаданими. Відомий заголовок: ${topic}.${authorText} Я не переглядав відео, тому деталі самого ролика не додаються.`
      : "Модель повернула невалідний JSON, а локальні метадані не містять заголовка, опису або автора. Потрібен повторний аналіз після збагачення метаданих.",
    category: hasMetadata ? inferCategory(input) : "Невідомо",
    tags: extractTags(input),
    actionItems: hasMetadata
      ? ["Переглянути ролик вручну", "За потреби додати власну нотатку до Telegram-повідомлення"]
      : ["Повторити аналіз після отримання метаданих"],
    score: hasMetadata ? 3 : 1,
    language: inferLanguage(input),
    contentType: inferContentType(input),
    rawResponse
  };
}

function validateAnalysis(content: string, rawResponse: unknown): LinkAnalysisResult {
  const parsed = parseJsonObject(content);

  return {
    summary: requireString(parsed.summary, "summary"),
    detailedSummary: requireString(parsed.detailedSummary, "detailedSummary"),
    category: requireString(parsed.category, "category"),
    tags: requireStringArray(parsed.tags, "tags"),
    actionItems: requireStringArray(parsed.actionItems, "actionItems"),
    score: clampScore(parsed.score),
    language: requireString(parsed.language, "language"),
    contentType: requireString(parsed.contentType, "contentType"),
    rawResponse
  };
}

export class OllamaProvider implements AnalysisProvider {
  readonly model: string;

  constructor(private readonly config: AppConfig) {
    this.model = config.ollamaModel;
  }

  async analyze(input: LinkAnalysisInput): Promise<LinkAnalysisResult> {
    const endpoint = new URL("/api/chat", this.config.ollamaBaseUrl);
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        model: this.config.ollamaModel,
        stream: false,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: buildUserPrompt(input) }
        ],
        options: {
          temperature: 0,
          num_predict: 900
        },
        format: analysisJsonSchema
      })
    });

    const raw = await response.json().catch(() => undefined) as OllamaChatResponse | undefined;

    if (!response.ok) {
      throw new AnalysisProviderError(`Ollama request failed with HTTP ${response.status}`, raw);
    }

    const content = raw?.message?.content ?? raw?.response;
    if (!content) {
      throw new AnalysisProviderError("Ollama response did not include message content", raw);
    }

    try {
      return validateAnalysis(content, raw);
    } catch (error) {
      const fallback = fallbackAnalysis(input, raw);
      return {
        ...fallback,
        rawResponse: {
          parseError: error instanceof Error ? error.message : "Invalid AI response",
          ollamaResponse: raw
        }
      };
    }
  }
}
