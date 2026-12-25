#!/usr/bin/env python3
"""Zero-dependency MIT-licensed Python MCP stdio server for SocialBlade Scraper on Apify.

Actor URL: https://apify.com/benthepythondev/socialblade-scraper
Hosted MCP: https://mcp.apify.com/?actors=benthepythondev/socialblade-scraper
"""
from __future__ import annotations

import json
import os
import re
import statistics
import sys
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Callable

SERVER_NAME = "apify-socialblade-scraper-mcp"
SERVER_VERSION = "1.0.0"
PROTOCOL_VERSION = "2025-06-18"
ACTOR_SLUG = "benthepythondev~socialblade-scraper"
ACTOR_URL = "https://apify.com/benthepythondev/socialblade-scraper"
HOSTED_MCP_URL = "https://mcp.apify.com/?actors=benthepythondev/socialblade-scraper"
APIFY_SYNC_URL = f"https://api.apify.com/v2/acts/{ACTOR_SLUG}/run-sync-get-dataset-items"

PLATFORMS = ("youtube", "tiktok", "instagram", "twitch")
INCLUDE_HISTORY_OPTIONS = ("yes", "no")
YOUTUBE_CATEGORIES = (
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
)
SORT_BY_BY_PLATFORM = {
    "youtube": ("subscribers", "views", "videos"),
    "tiktok": ("followers", "likes"),
    "instagram": ("followers",),
    "twitch": ("followers",),
}
MAX_PROFILES = 100
MAX_URLS_OR_HANDLES = 20

TOOL_ANNOTATIONS = {
    "readOnlyHint": True,
    "destructiveHint": False,
    "idempotentHint": True,
    "openWorldHint": True,
}

SHARED_PROFILE_PROPERTIES = {
    "profileUrls": {
        "type": "array",
        "items": {"type": "string"},
        "maxItems": MAX_URLS_OR_HANDLES,
        "description": "Creator profile URLs from SocialBlade, YouTube, TikTok, Instagram, or Twitch.",
    },
    "handles": {
        "type": "array",
        "items": {"type": "string"},
        "maxItems": MAX_URLS_OR_HANDLES,
        "description": "Bare creator handles such as @mkbhd or khaby.lame, or YouTube channel IDs (UC...).",
    },
    "platform": {
        "type": "string",
        "enum": list(PLATFORMS),
        "default": "youtube",
        "description": "Platform for bare handles: youtube, tiktok, instagram, or twitch.",
    },
    "maxProfiles": {
        "type": "integer",
        "minimum": 1,
        "maximum": MAX_PROFILES,
        "default": 10,
        "description": "Maximum profiles processed in one run (1 to 100, default 10).",
    },
    "includeHistory": {
        "type": "string",
        "enum": list(INCLUDE_HISTORY_OPTIONS),
        "default": "yes",
        "description": "Include 15-day daily history, 7/30/90-day gains, and spike dates (yes or no).",
    },
    "trackHistory": {
        "type": "boolean",
        "default": False,
        "description": "Persist daily history across runs in your Apify socialblade-history key-value store.",
    },
    "maxTotalChargeUsd": {
        "type": "number",
        "minimum": 0.01,
        "maximum": 100,
        "description": "Optional Apify run spend cap in USD.",
    },
}

TOOLS = [
    {
        "name": "get_socialblade_creator_stats",
        "title": "Get SocialBlade Creator Stats",
        "description": "Fetch public SocialBlade statistics, grade, global/country/category ranks, views, and 15-day daily history for YouTube, TikTok, Instagram, and Twitch creators.",
        "annotations": TOOL_ANNOTATIONS,
        "inputSchema": {"type": "object", "properties": SHARED_PROFILE_PROPERTIES, "additionalProperties": False},
    },
    {
        "name": "get_socialblade_top_creators",
        "title": "Get SocialBlade Top Creators Ranking",
        "description": "Fetch SocialBlade's public top creator leaderboard (mode: ranking) for YouTube (filterable by category and country), TikTok, Instagram, or Twitch.",
        "annotations": TOOL_ANNOTATIONS,
        "inputSchema": {
            "type": "object",
            "properties": {
                "platform": {"type": "string", "enum": list(PLATFORMS), "default": "youtube"},
                "sortBy": {"type": "string"},
                "category": {"type": "string", "enum": list(YOUTUBE_CATEGORIES)},
                "country": {"type": "string"},
                "maxProfiles": {"type": "integer", "minimum": 1, "maximum": MAX_PROFILES, "default": 10},
                "maxTotalChargeUsd": {"type": "number", "minimum": 0.01, "maximum": 100},
            },
            "additionalProperties": False,
        },
    },
    {
        "name": "track_socialblade_creator_history",
        "title": "Track SocialBlade Creator History",
        "description": "Run benthepythondev/socialblade-scraper with trackHistory: true and includeHistory: yes to accumulate multi-month daily history in your Apify account.",
        "annotations": TOOL_ANNOTATIONS,
        "inputSchema": {
            "type": "object",
            "properties": {
                k: SHARED_PROFILE_PROPERTIES[k]
                for k in ("profileUrls", "handles", "platform", "maxProfiles", "maxTotalChargeUsd")
            },
            "additionalProperties": False,
        },
    },
    {
        "name": "compare_socialblade_creators",
        "title": "Compare SocialBlade Creators",
        "description": "Fetch SocialBlade profiles across YouTube, TikTok, Instagram, and Twitch and compute cross-platform audience benchmarks and grade distribution.",
        "annotations": TOOL_ANNOTATIONS,
        "inputSchema": {"type": "object", "properties": SHARED_PROFILE_PROPERTIES, "additionalProperties": False},
    },
]


def _clamp_int(value: Any, min_val: int, max_val: int, fallback: int) -> int:
    if value is None or value == "":
        return fallback
    if isinstance(value, bool):
        raise ValueError(f"Expected integer, got boolean {value!r}")
    num = int(value)
    if num < min_val or num > max_val:
        raise ValueError(f"Value {num} out of range [{min_val}, {max_val}]")
    return num


def _normalize_profile_urls(raw: Any) -> list[dict[str, str]]:
    if raw is None:
        return []
    if not isinstance(raw, list):
        raise ValueError("profileUrls must be a list of URL strings or {url} objects")
    if len(raw) > MAX_URLS_OR_HANDLES:
        raise ValueError(f"profileUrls supports at most {MAX_URLS_OR_HANDLES} items")
    out: list[dict[str, str]] = []
    for item in raw:
        url = item.strip() if isinstance(item, str) else str((item or {}).get("url") or "").strip()
        if url:
            out.append({"url": url})
    return out


def _normalize_handles(raw: Any) -> list[str]:
    if raw is None:
        return []
    if not isinstance(raw, list):
        raise ValueError("handles must be a list of strings")
    if len(raw) > MAX_URLS_OR_HANDLES:
        raise ValueError(f"handles supports at most {MAX_URLS_OR_HANDLES} items")
    return [str(x).strip() for x in raw if str(x or "").strip()]


def build_profiles_payload(args: dict[str, Any] | None = None, *, force_track_history: bool | None = None) -> dict[str, Any]:
    data = args or {}
    platform = str(data.get("platform") or "youtube").strip().lower()
    if platform not in PLATFORMS:
        raise ValueError(f"platform must be one of: {', '.join(PLATFORMS)}")

    include_history = "yes" if force_track_history else str(data.get("includeHistory") or "yes").strip().lower()
    if include_history not in INCLUDE_HISTORY_OPTIONS:
        raise ValueError(f"includeHistory must be one of: {', '.join(INCLUDE_HISTORY_OPTIONS)}")

    profile_urls = _normalize_profile_urls(data.get("profileUrls"))
    handles = _normalize_handles(data.get("handles"))
    if not profile_urls and not handles:
        raise ValueError("Provide at least one entry in profileUrls or handles")

    payload: dict[str, Any] = {
        "mode": "profiles",
        "platform": platform,
        "maxProfiles": _clamp_int(data.get("maxProfiles"), 1, MAX_PROFILES, 10),
        "includeHistory": include_history,
        "trackHistory": bool(force_track_history) if force_track_history is not None else bool(data.get("trackHistory", False)),
    }
    if profile_urls:
        payload["profileUrls"] = profile_urls
    if handles:
        payload["handles"] = handles
    return payload


def build_ranking_payload(args: dict[str, Any] | None = None) -> dict[str, Any]:
    data = args or {}
    platform = str(data.get("platform") or "youtube").strip().lower()
    if platform not in PLATFORMS:
        raise ValueError(f"platform must be one of: {', '.join(PLATFORMS)}")

    payload: dict[str, Any] = {
        "mode": "ranking",
        "platform": platform,
        "maxProfiles": _clamp_int(data.get("maxProfiles"), 1, MAX_PROFILES, 10),
    }

    sort_by = str(data.get("sortBy") or "").strip().lower()
    if sort_by:
        allowed = SORT_BY_BY_PLATFORM[platform]
        if sort_by not in allowed:
            raise ValueError(f"sortBy for {platform} must be one of: {', '.join(allowed)}")
        payload["sortBy"] = sort_by

    category = str(data.get("category") or "").strip().lower()
    if category:
        if platform != "youtube":
            raise ValueError("category filter is supported for youtube ranking only")
        if category not in YOUTUBE_CATEGORIES:
            raise ValueError(f"category must be one of: {', '.join(YOUTUBE_CATEGORIES)}")
        payload["category"] = category

    country = str(data.get("country") or "").strip().upper()
    if country:
        if platform != "youtube":
            raise ValueError("country filter is supported for youtube ranking only")
        if not re.fullmatch(r"[A-Z]{2}", country):
            raise ValueError("country must be a two-letter ISO code such as US, DE, or BR")
        payload["country"] = country

    return payload


def build_apify_url(max_total_charge_usd: Any = None) -> str:
    params: dict[str, str] = {"clean": "true", "format": "json"}
    if max_total_charge_usd is not None and max_total_charge_usd != "":
        cap = float(max_total_charge_usd)
        if cap < 0.01 or cap > 100:
            raise ValueError("maxTotalChargeUsd must be between 0.01 and 100")
        params["maxTotalChargeUsd"] = str(cap)
    return f"{APIFY_SYNC_URL}?{urllib.parse.urlencode(params)}"


def default_http_post(url: str, headers: dict[str, str], body: bytes) -> tuple[int, str]:
    req = urllib.request.Request(url, data=body, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=180) as resp:
            return resp.status, resp.read().decode("utf-8")
    except urllib.error.HTTPError as exc:
        return exc.code, exc.read().decode("utf-8", errors="replace")


def call_apify_actor(
    payload: dict[str, Any],
    *,
    token: str | None = None,
    max_total_charge_usd: Any = None,
    http_post: Callable[[str, dict[str, str], bytes], tuple[int, str]] | None = None,
) -> list[dict[str, Any]]:
    resolved_token = (token if token is not None else os.environ.get("APIFY_TOKEN", "")).strip()
    if not resolved_token:
        raise ValueError("APIFY_TOKEN environment variable is required. Get a token at https://console.apify.com/settings/integrations")
    url = build_apify_url(max_total_charge_usd)
    headers = {
        "Authorization": f"Bearer {resolved_token}",
        "Content-Type": "application/json",
        "Accept": "application/json",
    }
    post_fn = http_post or default_http_post
    status, text = post_fn(url, headers, json.dumps(payload).encode("utf-8"))
    if status < 200 or status >= 300:
        raise RuntimeError(f"Apify API error HTTP {status}: {text[:300]}")
    parsed = json.loads(text)
    if not isinstance(parsed, list):
        raise RuntimeError("Unexpected Apify dataset response: expected JSON array")
    return [row for row in parsed if isinstance(row, dict) and (row.get("username") or row.get("profile_url"))]


def summarize_creators(rows: list[dict[str, Any]], query: dict[str, Any] | None = None) -> dict[str, Any]:
    audiences = [
        float(r["audience_count"])
        for r in rows
        if r.get("audience_count") is not None and not isinstance(r.get("audience_count"), bool)
    ]
    platform_counts: dict[str, int] = {}
    grade_counts: dict[str, int] = {}
    for row in rows:
        plat = str(row.get("platform") or "unknown").strip().lower()
        platform_counts[plat] = platform_counts.get(plat, 0) + 1
        grade = str(row.get("grade") or "").strip()
        if grade:
            grade_counts[grade] = grade_counts.get(grade, 0) + 1

    ranked = sorted(rows, key=lambda r: float(r.get("audience_count") or -1), reverse=True)
    compact = [
        {
            "platform": r.get("platform"),
            "username": r.get("username"),
            "display_name": r.get("display_name"),
            "audience_count": r.get("audience_count"),
            "grade": r.get("grade"),
            "sb_rank": r.get("sb_rank"),
            "views": r.get("views"),
            "audience_gain_7d": r.get("audience_gain_7d"),
            "views_gain_7d": r.get("views_gain_7d"),
            "history_days": r.get("history_days"),
            "spike_summary": r.get("spike_summary"),
            "profile_url": r.get("profile_url"),
        }
        for r in ranked
    ]

    return {
        "actor": ACTOR_URL,
        "query": query or {},
        "totalCreators": len(rows),
        "audienceMin": min(audiences) if audiences else None,
        "audienceMedian": statistics.median(audiences) if audiences else None,
        "audienceMax": max(audiences) if audiences else None,
        "platformBreakdown": platform_counts,
        "gradeBreakdown": grade_counts,
        "creators": compact,
    }


def handle_tool_call(
    name: str,
    args: dict[str, Any] | None = None,
    *,
    token: str | None = None,
    http_post: Callable[[str, dict[str, str], bytes], tuple[int, str]] | None = None,
) -> dict[str, Any]:
    tool_args = args if isinstance(args, dict) else {}
    cap = tool_args.get("maxTotalChargeUsd")

    if name == "get_socialblade_creator_stats":
        payload = build_profiles_payload(tool_args)
        items = call_apify_actor(payload, token=token, max_total_charge_usd=cap, http_post=http_post)
        return {"actor": ACTOR_URL, "mode": "profiles", "count": len(items), "items": items}
    if name == "get_socialblade_top_creators":
        payload = build_ranking_payload(tool_args)
        items = call_apify_actor(payload, token=token, max_total_charge_usd=cap, http_post=http_post)
        return {"actor": ACTOR_URL, "mode": "ranking", "platform": payload["platform"], "count": len(items), "items": items}
    if name == "track_socialblade_creator_history":
        payload = build_profiles_payload(tool_args, force_track_history=True)
        items = call_apify_actor(payload, token=token, max_total_charge_usd=cap, http_post=http_post)
        return {"actor": ACTOR_URL, "mode": "profiles", "trackHistory": True, "count": len(items), "items": items}
    if name == "compare_socialblade_creators":
        payload = build_profiles_payload(tool_args)
        items = call_apify_actor(payload, token=token, max_total_charge_usd=cap, http_post=http_post)
        return summarize_creators(items, payload)
    raise ValueError(f"Unknown tool: {name}")


def handle_rpc_message(
    msg: dict[str, Any],
    *,
    token: str | None = None,
    http_post: Callable[[str, dict[str, str], bytes], tuple[int, str]] | None = None,
) -> dict[str, Any] | None:
    if not isinstance(msg, dict):
        return None
    req_id = msg.get("id")
    method = msg.get("method")
    params = msg.get("params") or {}

    if method in ("notifications/initialized", "notifications/cancelled"):
        return None
    if method == "ping":
        return {"jsonrpc": "2.0", "id": req_id, "result": {}}
    if method == "initialize":
        return {
            "jsonrpc": "2.0",
            "id": req_id,
            "result": {
                "protocolVersion": PROTOCOL_VERSION,
                "capabilities": {"tools": {"listChanged": False}},
                "serverInfo": {"name": SERVER_NAME, "version": SERVER_VERSION},
                "instructions": f"Read-only SocialBlade creator stats and ranking MCP server backed by {ACTOR_URL}. Pass APIFY_TOKEN in env.",
            },
        }
    if method == "tools/list":
        return {"jsonrpc": "2.0", "id": req_id, "result": {"tools": TOOLS}}
    if method == "tools/call":
        try:
            structured = handle_tool_call(
                str(params.get("name") or ""),
                params.get("arguments"),
                token=token,
                http_post=http_post,
            )
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "content": [{"type": "text", "text": json.dumps(structured, indent=2)}],
                    "structuredContent": structured,
                    "isError": False,
                },
            }
        except Exception as exc:  # noqa: BLE001
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "content": [{"type": "text", "text": f"Error: {exc}"}],
                    "isError": True,
                },
            }
    return {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32601, "message": f"Method not found: {method}"}}


def main() -> int:
    for line in sys.stdin:
        trimmed = line.strip()
        if not trimmed:
            continue
        try:
            parsed = json.loads(trimmed)
        except json.JSONDecodeError as exc:
            sys.stdout.write(
                json.dumps({"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": f"Parse error: {exc}"}}) + "\n"
            )
            sys.stdout.flush()
            continue
        reply = handle_rpc_message(parsed)
        if reply is not None:
            sys.stdout.write(json.dumps(reply) + "\n")
            sys.stdout.flush()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
