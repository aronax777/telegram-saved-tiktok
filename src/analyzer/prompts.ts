import type { LinkAnalysisInput } from "./types.js";

export const systemPrompt = `You are a local personal bookmark cataloging assistant.
You analyze saved TikTok links based only on the available metadata:
- URL
- Telegram message text
- title
- description
- author

Do not claim that you watched the video.
Do not invent facts that are not present in the input.
If there is not enough information, say so explicitly in the summary.
Prefer specific categories in Ukrainian when metadata is available.
Return one valid JSON object only.
Do not include markdown.
Do not include explanations.
Do not include thinking text.
Do not use unescaped double quotes inside string values.`;

export function buildUserPrompt(input: LinkAnalysisInput): string {
  return `Analyze this saved TikTok bookmark and return exactly one valid JSON object.

Expected JSON:
{
  "summary": "short summary in Ukrainian",
  "detailedSummary": "more detailed explanation in Ukrainian",
  "category": "one category",
  "tags": ["tag1", "tag2", "tag3"],
  "actionItems": ["action1", "action2"],
  "score": 1,
  "language": "uk/en/unknown",
  "contentType": "tutorial/opinion/tool_review/news/idea/unknown"
}

Field rules:
- summary: one short sentence in Ukrainian.
- detailedSummary: one paragraph in Ukrainian, maximum 500 characters.
- category: one concise Ukrainian category.
- tags: 3 to 7 short tags.
- actionItems: 1 to 5 useful actions for me as the bookmark owner.
- score: integer from 1 to 10.
- language: uk, ru, en, or unknown.
- contentType: tutorial, opinion, tool_review, news, idea, or unknown.

Input:
${JSON.stringify({
  id: input.id,
  url: input.url,
  telegramText: input.telegramText,
  title: input.title,
  description: input.description,
  author: input.author
}, null, 2)}`;
}
