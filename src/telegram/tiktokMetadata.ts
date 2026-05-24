export interface TikTokMetadata {
  title: string | null;
  description: string | null;
  author: string | null;
  thumbnailUrl: string | null;
  resolvedUrl: string | null;
}

interface TikTokOEmbedResponse {
  title?: string;
  author_name?: string;
  thumbnail_url?: string;
}

const REQUEST_TIMEOUT_MS = 12_000;

function timeoutSignal(): AbortSignal {
  return AbortSignal.timeout(REQUEST_TIMEOUT_MS);
}

function normalizeText(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

async function resolveTikTokRedirect(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, {
      method: "HEAD",
      redirect: "manual",
      signal: timeoutSignal(),
      headers: {
        "user-agent": "telegram-saved-catalog/0.1"
      }
    });

    const location = response.headers.get("location");
    if (!location) {
      return null;
    }

    return new URL(location, url).toString();
  } catch {
    return null;
  }
}

async function fetchTikTokOEmbed(url: string): Promise<TikTokOEmbedResponse | null> {
  try {
    const endpoint = new URL("https://www.tiktok.com/oembed");
    endpoint.searchParams.set("url", url);

    const response = await fetch(endpoint, {
      method: "GET",
      signal: timeoutSignal(),
      headers: {
        "accept": "application/json",
        "user-agent": "telegram-saved-catalog/0.1"
      }
    });

    if (!response.ok) {
      return null;
    }

    return await response.json() as TikTokOEmbedResponse;
  } catch {
    return null;
  }
}

export async function enrichTikTokMetadata(url: string): Promise<TikTokMetadata | null> {
  const resolvedUrl = await resolveTikTokRedirect(url);
  const oembed = await fetchTikTokOEmbed(url) ?? (resolvedUrl ? await fetchTikTokOEmbed(resolvedUrl) : null);

  if (!oembed && !resolvedUrl) {
    return null;
  }

  const title = normalizeText(oembed?.title);

  return {
    title,
    description: null,
    author: normalizeText(oembed?.author_name),
    thumbnailUrl: normalizeText(oembed?.thumbnail_url),
    resolvedUrl
  };
}
