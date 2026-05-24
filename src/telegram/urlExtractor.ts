const SUPPORTED_TIKTOK_HOSTS = new Set([
  "tiktok.com",
  "www.tiktok.com",
  "m.tiktok.com",
  "vm.tiktok.com",
  "vt.tiktok.com"
]);

function withProtocol(url: string): string {
  if (/^https?:\/\//i.test(url)) {
    return url;
  }

  return `https://${url}`;
}

function trimTrailingPunctuation(url: string): string {
  let trimmed = url.trim();
  while (/[),.;!?]$/.test(trimmed)) {
    trimmed = trimmed.slice(0, -1);
  }

  return trimmed;
}

export function extractUrls(text: string): string[] {
  const matches = text.match(/(?:https?:\/\/)?(?:www\.|m\.|vm\.|vt\.)?tiktok\.com\/[^\s<>"']+/gi) ?? [];
  return [...new Set(matches.map(trimTrailingPunctuation).filter(Boolean))];
}

export function isTikTokUrl(url: string): boolean {
  try {
    const parsed = new URL(withProtocol(trimTrailingPunctuation(url)));
    return SUPPORTED_TIKTOK_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}
