# Ready-to-paste Prompts for SocialBlade Scraper MCP

Use these prompts directly in Claude Desktop, Claude Code, Cursor, VS Code Copilot, Windsurf, or Codex after connecting the MCP server.

## 1. Cross-platform creator stats and 15-day history
> Use `get_socialblade_creator_stats` with `profileUrls: ["https://socialblade.com/youtube/handle/mkbhd", "https://socialblade.com/tiktok/user/khaby.lame", "https://socialblade.com/twitch/user/shroud"]` and `maxTotalChargeUsd: 0.05`. Summarize audience size, SocialBlade grade, global rank, 7-day gains, and any spike warnings.

## 2. Top US tech channels on YouTube
> Call `get_socialblade_top_creators` with `platform: "youtube"`, `category: "tech"`, `country: "US"`, `sortBy: "subscribers"`, and `maxProfiles: 25`. Return a ranked table of channel name, subscribers, total views, and SocialBlade profile URL.

## 3. Long-term history tracking for sponsorship vetting
> Run `track_socialblade_creator_history` on `handles: ["@mkbhd", "@linustechtips"]` with `platform: "youtube"`. Report the current `history_days`, `history_from`, `views_gain_7d`, and `spike_summary`.

## 4. Cross-platform sponsorship shortlist comparison
> Use `compare_socialblade_creators` on our candidate creator URLs and report min, median, and max audience size, grade breakdown, and a sorted table from largest to smallest audience.
