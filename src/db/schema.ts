export const LINK_STATUSES = [
  "new",
  "pending_analysis",
  "analyzed",
  "analysis_failed",
  "ignored"
] as const;

export type LinkStatus = (typeof LINK_STATUSES)[number];

export interface TelegramMessageRecord {
  id: number;
  telegram_message_id: number;
  message_date: string | null;
  text: string | null;
  raw_json: string | null;
  imported_at: string;
}

export interface LinkRecord {
  id: number;
  telegram_message_id: number;
  original_url: string;
  normalized_url: string;
  platform: string;
  title: string | null;
  description: string | null;
  author: string | null;
  thumbnail_url: string | null;
  status: LinkStatus;
  is_archived: number;
  created_at: string;
  updated_at: string;
}

export interface LinkAnalysisRecord {
  id: number;
  link_id: number;
  summary: string | null;
  detailed_summary: string | null;
  category: string | null;
  tags_json: string | null;
  action_items_json: string | null;
  score: number | null;
  language: string | null;
  content_type: string | null;
  model: string | null;
  raw_response_json: string | null;
  analyzed_at: string;
}

export interface LinkListItem extends LinkRecord {
  telegram_text: string | null;
  message_date: string | null;
  summary: string | null;
  detailed_summary: string | null;
  category: string | null;
  tags_json: string | null;
  action_items_json: string | null;
  score: number | null;
  language: string | null;
  content_type: string | null;
  model: string | null;
  raw_response_json: string | null;
  analyzed_at: string | null;
}

export function isLinkStatus(value: string): value is LinkStatus {
  return LINK_STATUSES.includes(value as LinkStatus);
}
