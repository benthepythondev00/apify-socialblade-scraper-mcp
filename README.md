# SocialBlade Scraper - Creator Stats and History MCP Wrapper Kit (Apify)

**SocialBlade Scraper MCP** is an open-source, MIT-licensed, zero-dependency Node.js (`>= 18`) and Python (`>= 3.10`) Model Context Protocol (MCP) stdio wrapper for the live [SocialBlade Scraper - Creator Stats and History](https://apify.com/benthepythondev/socialblade-scraper) Actor on Apify. It gives Claude Desktop, Claude Code, Cursor, VS Code, Windsurf, Codex CLI, and OpenAI Agents direct read-only access to YouTube, TikTok, Instagram, and Twitch creator stats, grades, ranks, 15-day daily history, and top creator leaderboards.

Last verified: **2026-12-25** | Actor build: **1.0.35** | License: **MIT** | Author: [benthepythondev00](https://github.com/benthepythondev00)

## Quick links

- **Apify Actor page (pricing, schema, runs):** https://apify.com/benthepythondev/socialblade-scraper
- **Hosted Apify MCP (Streamable HTTP, no local install):** `https://mcp.apify.com/?actors=benthepythondev/socialblade-scraper`
- **Official MCP Registry ID:** `io.github.benthepythondev00/socialblade-scraper`
- **Companion n8n and Make.com templates:** https://github.com/benthepythondev00/apify-socialblade-scraper-n8n-make-templates

## What tools does this MCP server expose?

Every tool is read-only (`readOnlyHint: true`, `destructiveHint: false`) and supports an optional `maxTotalChargeUsd` spend cap passed to Apify.

| Tool | Purpose | Key inputs |
|---|---|---|
| `get_socialblade_creator_stats` | Fetch SocialBlade stats, grade, global/country/category ranks, views, and 15-day daily history for one or more creators | `profileUrls`, `handles`, `platform`, `maxProfiles`, `includeHistory`, `trackHistory`, `maxTotalChargeUsd` |
| `get_socialblade_top_creators` | Fetch SocialBlade's public top creator leaderboard (`mode: ranking`) for YouTube, TikTok, Instagram, or Twitch | `platform`, `sortBy`, `category` (YouTube), `country` (YouTube), `maxProfiles`, `maxTotalChargeUsd` |
| `track_socialblade_creator_history` | Run with `trackHistory: true` and `includeHistory: "yes"` to accumulate multi-month daily history in your Apify `socialblade-history` store | `profileUrls`, `handles`, `platform`, `maxProfiles`, `maxTotalChargeUsd` |
| `compare_socialblade_creators` | Benchmark creators across platforms and compute min/median/max `audience_count`, platform breakdown, and grade distribution | `profileUrls`, `handles`, `platform`, `maxProfiles`, `includeHistory`, `maxTotalChargeUsd` |

## Quick start (2 minutes)

### Option 1: Hosted Apify MCP (zero local install)

Point any Streamable HTTP MCP client at:

```text
https://mcp.apify.com/?actors=benthepythondev/socialblade-scraper
```

Send header `Authorization: Bearer <YOUR_APIFY_TOKEN>` (get a token at https://console.apify.com/settings/integrations). The hosted server exposes `benthepythondev--socialblade-scraper` directly.

### Option 2: Local Node.js or Python stdio MCP server (MIT, zero dependencies)

```bash
git clone https://github.com/benthepythondev00/apify-socialblade-scraper-mcp.git
cd apify-socialblade-scraper-mcp
export APIFY_TOKEN="your_apify_api_token"

# Run Node.js stdio server (Node >= 18)
node src/server.mjs

# Or run Python stdio server (Python >= 3.10)
python3 python/socialblade_apify_mcp.py
```

No `npm install` or `pip install` is required. Both servers use only built-in standard libraries (`node:readline` and global `fetch` in Node.js; `urllib.request`, `json`, and `statistics` in Python).

## Copy-paste client configs

Ready-to-use configuration files are included in `configs/`:

| Client | Config file | Transport |
|---|---|---|
| Claude Desktop | `configs/claude-desktop.json` | Local stdio |
| Claude Code CLI | `configs/claude-code.md` | Local stdio or Hosted HTTP |
| Cursor | `configs/cursor.mcp.json` | Local stdio |
| VS Code Copilot | `configs/vscode.mcp.json` | Local stdio (secret prompt) |
| Windsurf | `configs/windsurf.mcp.json` | Local stdio |
| OpenAI Codex CLI | `configs/codex-cli.toml` | Local stdio |
| ChatGPT Responses API | `configs/chatgpt-responses-api.json` | Hosted Streamable HTTP |
| OpenAI Agents SDK | `configs/openai-agents-sdk.py` | Local stdio |

### Claude Desktop (`claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "apify-socialblade-scraper": {
      "command": "node",
      "args": ["/ABSOLUTE/PATH/TO/apify-socialblade-scraper-mcp/src/server.mjs"],
      "env": {
        "APIFY_TOKEN": "YOUR_APIFY_TOKEN"
      }
    }
  }
}
```

### Claude Code CLI

```bash
claude mcp add apify-socialblade-scraper \
  -e APIFY_TOKEN=YOUR_APIFY_TOKEN \
  -- node "/ABSOLUTE/PATH/TO/apify-socialblade-scraper-mcp/src/server.mjs"
```

## Live sample output (verified 2026-12-25)

The full 3-creator cross-platform sample in [`examples/live-sample-creators.json`](examples/live-sample-creators.json) was captured directly from public Apify run `HkxG60iRyc06Wphax` (dataset `SALKjiMaMnSKiOWhg`, build `1.0.35`, covering `shroud` on Twitch, `khaby.lame` on TikTok, and `mkbhd` on YouTube):

```json
{
  "platform": "youtube",
  "id": "UCBJycsmduvYEL83R_U4JriQ",
  "username": "mkbhd",
  "display_name": "Marques Brownlee",
  "profile_url": "https://socialblade.com/youtube/handle/mkbhd",
  "country": "US",
  "channel_type": "tech",
  "grade": "B+",
  "audience_count": 21500000,
  "subscribers": 21500000,
  "views": 5972333498,
  "videos": 1875,
  "sb_rank": 14411,
  "audience_rank": 322,
  "views_rank": 3226,
  "country_rank": 146,
  "category_rank": 11,
  "history_days": 15,
  "audience_gain_7d": 0,
  "views_gain_7d": 15616176,
  "spike_summary": "views: 0 days with gains over 3x the median",
  "history_from": "2026-12-07",
  "scraped_at": "2026-12-21T19:18:52.921899+00:00"
}
```

In ranking mode (`get_socialblade_top_creators`), each row returns `rank`, `platform`, `username`, `display_name`, `profile_url`, `audience_count`, `views`, `videos`, `likes`, `country`, `channel_type`, and `verified` for up to 100 creators.

## Apify pay-per-event pricing

The MCP wrapper itself is free and MIT-licensed. Runs execute on your Apify account using the Actor's pay-per-event pricing (verified 2026-12-25 on [apify.com/benthepythondev/socialblade-scraper](https://apify.com/benthepythondev/socialblade-scraper)):

| Apify plan tier | Price per saved creator | Price per 1,000 creators | Actor start fee |
|---|---|---|---|
| Free | $0.003 | $3.00 | $0.00005 |
| Bronze | $0.0027 | $2.70 | $0.000045 |
| Silver | $0.00255 | $2.55 | $0.0000425 |
| Gold | $0.0024 | $2.40 | $0.00004 |

Links or handles that produce no dataset row are not billed.

## Frequently asked questions

### Does SocialBlade Scraper require a SocialBlade account or API key?
No. The Actor reads structured public creator statistics directly from SocialBlade pages. You only need an Apify API token.

### Which platforms and ranking filters are supported?
Profiles and leaderboards support `youtube`, `tiktok`, `instagram`, and `twitch`. On YouTube ranking mode, you can also filter by `category` (`comedy`, `education`, `entertainment`, `film`, `games`, `howto`, `music`, `news`, `nonprofit`, `people`, `sports`, `tech`) and two-letter `country` code (for example `US`, `DE`, `BR`).

### How do I keep more than 15 days of daily history?
Call `track_socialblade_creator_history` (or pass `trackHistory: true`) on a weekly schedule. The Actor merges each 15-day window into the `socialblade-history` key-value store in your Apify account so 30-day and 90-day gains populate automatically.

### How do I cap spending per tool call?
Pass `maxTotalChargeUsd` (for example `0.10`) alongside `maxProfiles`. The wrapper forwards `maxTotalChargeUsd` as a query parameter to Apify's synchronous run endpoint.

## Run tests offline

```bash
node --test tests/test_wrapper.mjs
python3 -m unittest discover -s tests -p "test_*.py" -v
```

## License

MIT License. See [LICENSE](LICENSE).
