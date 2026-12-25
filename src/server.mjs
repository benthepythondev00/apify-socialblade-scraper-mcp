#!/usr/bin/env node
/**
 * Zero-dependency MIT-licensed MCP stdio server for:
 * SocialBlade Scraper - Creator Stats and History on Apify.
 *
 * Actor URL: https://apify.com/benthepythondev/socialblade-scraper
 * Hosted MCP: https://mcp.apify.com/?actors=benthepythondev/socialblade-scraper
 * Endpoint: POST https://api.apify.com/v2/acts/benthepythondev~socialblade-scraper/run-sync-get-dataset-items
 */

import readline from "node:readline";
import { fileURLToPath } from "node:url";

export const SERVER_NAME = "apify-socialblade-scraper-mcp";
export const SERVER_VERSION = "1.0.0";
export const PROTOCOL_VERSION = "2025-06-18";
export const ACTOR_SLUG = "benthepythondev~socialblade-scraper";
export const ACTOR_URL = "https://apify.com/benthepythondev/socialblade-scraper";
export const HOSTED_MCP_URL = "https://mcp.apify.com/?actors=benthepythondev/socialblade-scraper";
export const APIFY_SYNC_URL = `https://api.apify.com/v2/acts/${ACTOR_SLUG}/run-sync-get-dataset-items`;

export const PLATFORMS = ["youtube", "tiktok", "instagram", "twitch"];
export const INCLUDE_HISTORY_OPTIONS = ["yes", "no"];
export const YOUTUBE_CATEGORIES = [
  "comedy",
  "education",
  "entertainment",
  "film",
  "games",
  "howto",
  "music",
  "news",
  "nonprofit",
  "people",
  "sports",
  "tech",
];
export const SORT_BY_BY_PLATFORM = {
  youtube: ["subscribers", "views", "videos"],
  tiktok: ["followers", "likes"],
  instagram: ["followers"],
  twitch: ["followers"],
};
export const MAX_PROFILES = 100;
export const MAX_URLS_OR_HANDLES = 20;

const TOOL_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};

const SHARED_PROFILE_PROPERTIES = {
  profileUrls: {
    type: "array",
    items: { type: "string" },
    maxItems: MAX_URLS_OR_HANDLES,
    description:
      "Creator profile URLs from SocialBlade, YouTube, TikTok, Instagram, or Twitch (for example https://socialblade.com/youtube/handle/mkbhd or https://www.youtube.com/@mkbhd).",
  },
  handles: {
    type: "array",
    items: { type: "string" },
    maxItems: MAX_URLS_OR_HANDLES,
    description:
      "Bare creator handles such as @mkbhd or khaby.lame, or YouTube channel IDs (UC...). Uses platform below.",
  },
  platform: {
    type: "string",
    enum: PLATFORMS,
    default: "youtube",
    description: "Platform for bare handles: youtube, tiktok, instagram, or twitch. Full URLs ignore this field.",
  },
  maxProfiles: {
    type: "integer",
    minimum: 1,
    maximum: MAX_PROFILES,
    default: 10,
    description: "Maximum profiles to process in one run (1 to 100, default 10).",
  },
  includeHistory: {
    type: "string",
    enum: INCLUDE_HISTORY_OPTIONS,
    default: "yes",
    description: "Set yes to include 15-day daily history, 7/30/90-day gains, and spike dates; set no for profile stats only.",
  },
  trackHistory: {
    type: "boolean",
    default: false,
    description: "Persist daily history across runs in your Apify socialblade-history key-value store.",
  },
  maxTotalChargeUsd: {
    type: "number",
    minimum: 0.01,
    maximum: 100,
    description: "Optional Apify run spend cap in USD passed as query parameter maxTotalChargeUsd.",
  },
};

export const TOOLS = [
  {
    name: "get_socialblade_creator_stats",
    title: "Get SocialBlade Creator Stats",
    description:
      "Fetch public SocialBlade statistics, grade, global/country/category ranks, views, and 15-day daily history for YouTube, TikTok, Instagram, and Twitch creators via the benthepythondev/socialblade-scraper Apify Actor.",
    annotations: TOOL_ANNOTATIONS,
    inputSchema: { type: "object", properties: SHARED_PROFILE_PROPERTIES, additionalProperties: false },
  },
  {
    name: "get_socialblade_top_creators",
    title: "Get SocialBlade Top Creators Ranking",
    description:
      "Fetch SocialBlade's public top creator leaderboard (mode: ranking) for YouTube (filterable by category and two-letter country code), TikTok, Instagram, or Twitch, returning up to 100 ranked creators.",
    annotations: TOOL_ANNOTATIONS,
    inputSchema: {
      type: "object",
      properties: {
        platform: {
          type: "string",
          enum: PLATFORMS,
          default: "youtube",
          description: "Leaderboard platform: youtube, tiktok, instagram, or twitch.",
        },
        sortBy: {
          type: "string",
          description: "Sort metric: YouTube (subscribers, views, videos), TikTok (followers, likes), Instagram/Twitch (followers).",
        },
        category: {
          type: "string",
          enum: YOUTUBE_CATEGORIES,
          description: "YouTube only category filter (comedy, education, entertainment, film, games, howto, music, news, nonprofit, people, sports, tech).",
        },
        country: {
          type: "string",
          description: "YouTube only two-letter ISO country code such as US, DE, or BR.",
        },
        maxProfiles: {
          type: "integer",
          minimum: 1,
          maximum: MAX_PROFILES,
          default: 10,
          description: "Number of top creators to return (1 to 100, default 10).",
        },
        maxTotalChargeUsd: {
          type: "number",
          minimum: 0.01,
          maximum: 100,
          description: "Optional Apify run spend cap in USD.",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "track_socialblade_creator_history",
    title: "Track SocialBlade Creator History",
    description:
      "Run benthepythondev/socialblade-scraper with trackHistory: true and includeHistory: yes to build multi-month daily audience and views history in your Apify socialblade-history key-value store and return 7/30/90-day gains and spike dates.",
    annotations: TOOL_ANNOTATIONS,
    inputSchema: {
      type: "object",
      properties: {
        profileUrls: SHARED_PROFILE_PROPERTIES.profileUrls,
        handles: SHARED_PROFILE_PROPERTIES.handles,
        platform: SHARED_PROFILE_PROPERTIES.platform,
        maxProfiles: SHARED_PROFILE_PROPERTIES.maxProfiles,
        maxTotalChargeUsd: SHARED_PROFILE_PROPERTIES.maxTotalChargeUsd,
      },
      additionalProperties: false,
    },
  },
  {
    name: "compare_socialblade_creators",
    title: "Compare SocialBlade Creators",
    description:
      "Fetch SocialBlade profiles across YouTube, TikTok, Instagram, and Twitch and compute a structured cross-platform benchmark: creator count, platform breakdown, min/median/max audience_count, grade distribution, and ranked summary table.",
    annotations: TOOL_ANNOTATIONS,
    inputSchema: { type: "object", properties: SHARED_PROFILE_PROPERTIES, additionalProperties: false },
  },
];

function clampInt(value, minVal, maxVal, fallback) {
  if (value === undefined || value === null || value === "") return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(`Expected an integer, got ${JSON.stringify(value)}`);
  const i = Math.trunc(n);
  if (i < minVal || i > maxVal) throw new Error(`Value ${i} out of range [${minVal}, ${maxVal}]`);
  return i;
}

function normalizeProfileUrls(raw) {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) throw new Error("profileUrls must be an array of URL strings or {url} objects");
  if (raw.length > MAX_URLS_OR_HANDLES) throw new Error(`profileUrls supports at most ${MAX_URLS_OR_HANDLES} items`);
  const out = [];
  for (const item of raw) {
    const url = typeof item === "string" ? item.trim() : String(item?.url ?? "").trim();
    if (url) out.push({ url });
  }
  return out;
}

function normalizeHandles(raw) {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) throw new Error("handles must be an array of strings");
  if (raw.length > MAX_URLS_OR_HANDLES) throw new Error(`handles supports at most ${MAX_URLS_OR_HANDLES} items`);
  return raw.map((item) => String(item ?? "").trim()).filter(Boolean);
}

export function buildProfilesPayload(args = {}, overrides = {}) {
  const platform = String(args.platform ?? "youtube").trim().toLowerCase();
  if (!PLATFORMS.includes(platform)) throw new Error(`platform must be one of: ${PLATFORMS.join(", ")}`);

  const includeHistory = String(overrides.includeHistory ?? args.includeHistory ?? "yes").trim().toLowerCase();
  if (!INCLUDE_HISTORY_OPTIONS.includes(includeHistory)) {
    throw new Error(`includeHistory must be one of: ${INCLUDE_HISTORY_OPTIONS.join(", ")}`);
  }

  const profileUrls = normalizeProfileUrls(args.profileUrls);
  const handles = normalizeHandles(args.handles);
  if (profileUrls.length === 0 && handles.length === 0) {
    throw new Error("Provide at least one entry in profileUrls or handles");
  }

  const payload = {
    mode: "profiles",
    platform,
    maxProfiles: clampInt(args.maxProfiles, 1, MAX_PROFILES, 10),
    includeHistory,
    trackHistory: overrides.trackHistory !== undefined ? Boolean(overrides.trackHistory) : Boolean(args.trackHistory ?? false),
  };
  if (profileUrls.length > 0) payload.profileUrls = profileUrls;
  if (handles.length > 0) payload.handles = handles;
  return payload;
}

export function buildRankingPayload(args = {}) {
  const platform = String(args.platform ?? "youtube").trim().toLowerCase();
  if (!PLATFORMS.includes(platform)) throw new Error(`platform must be one of: ${PLATFORMS.join(", ")}`);

  const payload = {
    mode: "ranking",
    platform,
    maxProfiles: clampInt(args.maxProfiles, 1, MAX_PROFILES, 10),
  };

  if (args.sortBy !== undefined && args.sortBy !== null && String(args.sortBy).trim() !== "") {
    const sortBy = String(args.sortBy).trim().toLowerCase();
    const allowed = SORT_BY_BY_PLATFORM[platform];
    if (!allowed.includes(sortBy)) {
      throw new Error(`sortBy for ${platform} must be one of: ${allowed.join(", ")}`);
    }
    payload.sortBy = sortBy;
  }

  if (args.category !== undefined && args.category !== null && String(args.category).trim() !== "") {
    if (platform !== "youtube") throw new Error("category filter is supported for youtube ranking only");
    const category = String(args.category).trim().toLowerCase();
    if (!YOUTUBE_CATEGORIES.includes(category)) {
      throw new Error(`category must be one of: ${YOUTUBE_CATEGORIES.join(", ")}`);
    }
    payload.category = category;
  }

  if (args.country !== undefined && args.country !== null && String(args.country).trim() !== "") {
    if (platform !== "youtube") throw new Error("country filter is supported for youtube ranking only");
    const country = String(args.country).trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(country)) throw new Error("country must be a two-letter ISO code such as US, DE, or BR");
    payload.country = country;
  }

  return payload;
}

export function buildApifyUrl(maxTotalChargeUsd) {
  const params = new URLSearchParams({ clean: "true", format: "json" });
  if (maxTotalChargeUsd !== undefined && maxTotalChargeUsd !== null && maxTotalChargeUsd !== "") {
    const cap = Number(maxTotalChargeUsd);
    if (!Number.isFinite(cap) || cap < 0.01 || cap > 100) {
      throw new Error("maxTotalChargeUsd must be between 0.01 and 100");
    }
    params.set("maxTotalChargeUsd", String(cap));
  }
  return `${APIFY_SYNC_URL}?${params.toString()}`;
}

export async function callApifyActor(payload, options = {}) {
  const token = (options.token ?? process.env.APIFY_TOKEN ?? "").trim();
  if (!token) {
    throw new Error("APIFY_TOKEN environment variable is required. Get a token at https://console.apify.com/settings/integrations");
  }
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const url = buildApifyUrl(options.maxTotalChargeUsd);
  const response = await fetchImpl(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Apify API error HTTP ${response.status}: ${text.slice(0, 300)}`);
  const parsed = JSON.parse(text);
  if (!Array.isArray(parsed)) throw new Error("Unexpected Apify dataset response: expected JSON array");
  return parsed.filter((row) => row && typeof row === "object" && (row.username || row.profile_url));
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function summarizeCreators(rows, query = {}) {
  const audiences = rows.map((r) => Number(r.audience_count)).filter((n) => Number.isFinite(n) && n >= 0);
  const platformCounts = {};
  const gradeCounts = {};
  for (const row of rows) {
    const plat = String(row.platform ?? "unknown").trim().toLowerCase();
    platformCounts[plat] = (platformCounts[plat] || 0) + 1;
    const grade = String(row.grade ?? "").trim();
    if (grade) gradeCounts[grade] = (gradeCounts[grade] || 0) + 1;
  }

  const ranked = [...rows]
    .sort((a, b) => Number(b.audience_count ?? -1) - Number(a.audience_count ?? -1))
    .map((r) => ({
      platform: r.platform ?? null,
      username: r.username ?? null,
      display_name: r.display_name ?? null,
      audience_count: r.audience_count ?? null,
      grade: r.grade ?? null,
      sb_rank: r.sb_rank ?? null,
      views: r.views ?? null,
      audience_gain_7d: r.audience_gain_7d ?? null,
      views_gain_7d: r.views_gain_7d ?? null,
      history_days: r.history_days ?? null,
      spike_summary: r.spike_summary ?? null,
      profile_url: r.profile_url ?? null,
    }));

  return {
    actor: ACTOR_URL,
    query,
    totalCreators: rows.length,
    audienceMin: audiences.length ? Math.min(...audiences) : null,
    audienceMedian: median(audiences),
    audienceMax: audiences.length ? Math.max(...audiences) : null,
    platformBreakdown: platformCounts,
    gradeBreakdown: gradeCounts,
    creators: ranked,
  };
}

export async function handleToolCall(name, args = {}, options = {}) {
  const toolArgs = args && typeof args === "object" ? args : {};
  const callOpts = { ...options, maxTotalChargeUsd: toolArgs.maxTotalChargeUsd };

  if (name === "get_socialblade_creator_stats") {
    const payload = buildProfilesPayload(toolArgs);
    const items = await callApifyActor(payload, callOpts);
    return { actor: ACTOR_URL, mode: "profiles", count: items.length, items };
  }
  if (name === "get_socialblade_top_creators") {
    const payload = buildRankingPayload(toolArgs);
    const items = await callApifyActor(payload, callOpts);
    return { actor: ACTOR_URL, mode: "ranking", platform: payload.platform, count: items.length, items };
  }
  if (name === "track_socialblade_creator_history") {
    const payload = buildProfilesPayload(toolArgs, { trackHistory: true, includeHistory: "yes" });
    const items = await callApifyActor(payload, callOpts);
    return { actor: ACTOR_URL, mode: "profiles", trackHistory: true, count: items.length, items };
  }
  if (name === "compare_socialblade_creators") {
    const payload = buildProfilesPayload(toolArgs);
    const items = await callApifyActor(payload, callOpts);
    return summarizeCreators(items, payload);
  }
  throw new Error(`Unknown tool: ${name}`);
}

export async function handleRpcMessage(msg, options = {}) {
  if (!msg || typeof msg !== "object") return null;
  const { id, method, params } = msg;

  if (method === "notifications/initialized" || method === "notifications/cancelled") {
    return null;
  }
  if (method === "ping") {
    return { jsonrpc: "2.0", id, result: {} };
  }
  if (method === "initialize") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
        instructions: `Read-only SocialBlade creator stats and ranking MCP server backed by ${ACTOR_URL}. Pass APIFY_TOKEN in env.`,
      },
    };
  }
  if (method === "tools/list") {
    return { jsonrpc: "2.0", id, result: { tools: TOOLS } };
  }
  if (method === "tools/call") {
    try {
      const structured = await handleToolCall(params?.name, params?.arguments, options);
      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(structured, null, 2) }],
          structuredContent: structured,
          isError: false,
        },
      };
    } catch (err) {
      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        },
      };
    }
  }
  return {
    jsonrpc: "2.0",
    id: id ?? null,
    error: { code: -32601, message: `Method not found: ${method}` },
  };
}

function startStdioServer() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch (err) {
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: `Parse error: ${err.message}` } })}\n`
      );
      return;
    }
    const reply = await handleRpcMessage(parsed);
    if (reply !== null) {
      process.stdout.write(`${JSON.stringify(reply)}\n`);
    }
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  startStdioServer();
}
