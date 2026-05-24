# telegram-saved-catalog

A local personal-use web tool that imports TikTok links from Telegram Saved Messages into SQLite and catalogs them with optional Ollama analysis.

This is not a SaaS app. It has no multi-user auth, does not use PostgreSQL, Redis, Docker, Prisma, or external frontend CDNs, and does not download TikTok videos.

## Installation

```bash
npm install
cp .env.example .env
```

Runtime data is stored under `./data`. The default database path is `./data/catalog.db`, and the default Telegram session path is `./data/telegram.session.txt`.

## Telegram API ID and Hash

1. Open [https://my.telegram.org](https://my.telegram.org).
2. Log in with your Telegram account.
3. Open API development tools.
4. Create an app and copy the API ID and API hash.
5. Put them into `.env`:

```bash
TELEGRAM_API_ID=123456
TELEGRAM_API_HASH=your_api_hash
```

## Login

```bash
npm run login
```

The command asks for your phone number, Telegram code, and 2FA password if Telegram requires it. The session string is stored locally at `TELEGRAM_SESSION_PATH`.

## Run the Web UI

```bash
npm run dev
```

By default the server binds to `127.0.0.1` and opens at [http://localhost:3000](http://localhost:3000). It is not exposed to your LAN unless you change `HOST`.

## Import Links

```bash
npm run import
npm run import -- --limit 500
```

The importer reads recent Saved Messages, extracts TikTok URLs, normalizes them, and deduplicates by normalized URL. It does not follow redirects, so short TikTok URLs are preserved in v1.

For repeated import testing, clear imported catalog data while keeping the database schema and Telegram session:

```bash
npm run db:clear
```

## Analyze Links

```bash
npm run analyze
npm run analyze -- --reanalyze-weak
```

The analyzer sends available metadata to Ollama: URL, Telegram message text, title, and description. It does not claim to watch videos and does not download videos.
Before calling Ollama, it makes a lightweight TikTok metadata request for links without local metadata. This can resolve short-link context such as caption, author, and thumbnail without downloading the video. `--reanalyze-weak` retries already analyzed rows that look unhelpful, such as score `1`, unknown categories, or summaries saying there is not enough information.

## Ollama Configuration

`.env.example` defaults to:

```bash
AI_PROVIDER=ollama
OLLAMA_BASE_URL=http://192.168.50.100:11434
OLLAMA_MODEL=qwen3.6:27b-q4_K_M
```

Ollama is expected to be local or on your private network. Future external OpenAI-compatible providers may send bookmark metadata outside your machine, so they should be enabled deliberately.

## Development Checks

```bash
npm run typecheck
npm run lint
```

## Known Limitations

- v1 does not download TikTok videos.
- v1 does not download TikTok videos or aggressively scrape TikTok pages.
- AI analysis is limited to Telegram text plus lightweight TikTok oEmbed metadata when available.
- Search uses SQLite `LIKE`; FTS5 is a future improvement.
- Import and analysis run synchronously from the CLI or local web request.

## Future Improvements

- Optional redirect resolution for short TikTok URLs.
- FTS5 search.
- Additional metadata enrichment that respects TikTok rate limits and privacy.
- OpenAI-compatible analysis provider.
- Background job queue if local synchronous actions become slow.
