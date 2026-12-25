import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  ACTOR_URL,
  TOOLS,
  buildProfilesPayload,
  buildRankingPayload,
  buildApifyUrl,
  summarizeCreators,
  handleRpcMessage,
} from "../src/server.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sampleCreators = JSON.parse(
  fs.readFileSync(path.join(__dirname, "..", "examples", "live-sample-creators.json"), "utf8")
);

test("initialize and tools/list return four read-only tools", async () => {
  const init = await handleRpcMessage({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1.0" } },
  });
  assert.equal(init.result.serverInfo.name, "apify-socialblade-scraper-mcp");

  const list = await handleRpcMessage({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
  assert.equal(list.result.tools.length, 4);
  for (const tool of TOOLS) {
    assert.equal(tool.annotations.readOnlyHint, true);
    assert.equal(tool.annotations.destructiveHint, false);
  }
});

test("payload validation enforces SocialBlade profile and ranking bounds", () => {
  const prof = buildProfilesPayload({
    profileUrls: ["https://socialblade.com/youtube/handle/mkbhd"],
    handles: ["@mkbhd"],
    platform: "YouTube",
    maxProfiles: 5,
    includeHistory: "yes",
    trackHistory: true,
  });
  assert.equal(prof.mode, "profiles");
  assert.equal(prof.platform, "youtube");
  assert.deepEqual(prof.profileUrls, [{ url: "https://socialblade.com/youtube/handle/mkbhd" }]);
  assert.equal(prof.trackHistory, true);

  const rank = buildRankingPayload({
    platform: "youtube",
    sortBy: "subscribers",
    category: "tech",
    country: "us",
    maxProfiles: 25,
  });
  assert.equal(rank.mode, "ranking");
  assert.equal(rank.country, "US");
  assert.equal(rank.category, "tech");
  assert.equal(rank.maxProfiles, 25);

  assert.throws(() => buildProfilesPayload({}), /profileUrls or handles/);
  assert.throws(() => buildProfilesPayload({ handles: ["@mkbhd"], platform: "invalid" }), /platform/);
  assert.throws(() => buildRankingPayload({ platform: "tiktok", category: "tech" }), /youtube ranking only/);
  assert.throws(() => buildRankingPayload({ platform: "youtube", country: "USA" }), /two-letter/);
  assert.match(buildApifyUrl(0.15), /maxTotalChargeUsd=0\.15/);
});

test("summarizeCreators computes benchmarks on live sample output", () => {
  assert.equal(sampleCreators.length, 3);
  const summary = summarizeCreators(sampleCreators, { mode: "profiles" });
  assert.equal(summary.actor, ACTOR_URL);
  assert.equal(summary.totalCreators, 3);
  assert.equal(summary.audienceMin, 11279971);
  assert.equal(summary.audienceMedian, 21500000);
  assert.equal(summary.audienceMax, 162900000);
  assert.equal(summary.platformBreakdown.youtube, 1);
  assert.equal(summary.platformBreakdown.tiktok, 1);
  assert.equal(summary.platformBreakdown.twitch, 1);
  assert.equal(summary.gradeBreakdown["B+"], 2);
  assert.equal(summary.creators[0].username, "khaby.lame");
});

test("tools/call invokes mocked Apify fetch with Bearer token", async () => {
  let seenUrl = "";
  let seenAuth = "";
  let seenBody = null;
  const mockFetch = async (url, init) => {
    seenUrl = url;
    seenAuth = init.headers.Authorization;
    seenBody = JSON.parse(init.body);
    return {
      ok: true,
      status: 201,
      async text() {
        return JSON.stringify(sampleCreators);
      },
    };
  };

  const resp = await handleRpcMessage(
    {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: {
        name: "track_socialblade_creator_history",
        arguments: {
          profileUrls: ["https://socialblade.com/youtube/handle/mkbhd"],
          maxProfiles: 3,
          maxTotalChargeUsd: 0.05,
        },
      },
    },
    { token: "test-token", fetchImpl: mockFetch }
  );

  assert.equal(resp.result.isError, false);
  assert.equal(seenAuth, "Bearer test-token");
  assert.match(seenUrl, /maxTotalChargeUsd=0\.05/);
  assert.equal(seenBody.trackHistory, true);
  assert.equal(seenBody.includeHistory, "yes");
  assert.equal(resp.result.structuredContent.count, 3);
});
