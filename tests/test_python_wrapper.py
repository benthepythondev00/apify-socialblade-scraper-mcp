import json
import pathlib
import sys
import unittest

REPO_ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO_ROOT / "python"))

import socialblade_apify_mcp as mcp  # noqa: E402


class TestSocialBladeApifyMcp(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.sample = json.loads((REPO_ROOT / "examples" / "live-sample-creators.json").read_text(encoding="utf-8"))

    def test_initialize_and_tools_list(self) -> None:
        init = mcp.handle_rpc_message({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}})
        self.assertEqual(init["result"]["serverInfo"]["name"], "apify-socialblade-scraper-mcp")
        listed = mcp.handle_rpc_message({"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}})
        tools = listed["result"]["tools"]
        self.assertEqual(len(tools), 4)
        for tool in tools:
            self.assertTrue(tool["annotations"]["readOnlyHint"])
            self.assertFalse(tool["annotations"]["destructiveHint"])

    def test_payload_builders(self) -> None:
        p = mcp.build_profiles_payload(
            {"profileUrls": ["https://socialblade.com/youtube/handle/mkbhd"], "maxProfiles": 5}
        )
        self.assertEqual(p["mode"], "profiles")
        self.assertEqual(p["profileUrls"], [{"url": "https://socialblade.com/youtube/handle/mkbhd"}])
        self.assertFalse(p["trackHistory"])

        r = mcp.build_ranking_payload({"platform": "youtube", "category": "tech", "country": "us", "sortBy": "subscribers"})
        self.assertEqual(r["mode"], "ranking")
        self.assertEqual(r["country"], "US")

        with self.assertRaises(ValueError):
            mcp.build_profiles_payload({})
        with self.assertRaises(ValueError):
            mcp.build_ranking_payload({"platform": "twitch", "category": "games"})
        with self.assertRaises(ValueError):
            mcp.build_ranking_payload({"platform": "youtube", "country": "USA"})

    def test_tools_call_with_mock_http(self) -> None:
        seen: dict[str, object] = {}

        def fake_post(url: str, headers: dict[str, str], body: bytes) -> tuple[int, str]:
            seen["url"] = url
            seen["auth"] = headers["Authorization"]
            seen["payload"] = json.loads(body.decode("utf-8"))
            return 201, json.dumps(self.sample)

        resp = mcp.handle_rpc_message(
            {
                "jsonrpc": "2.0",
                "id": 3,
                "method": "tools/call",
                "params": {
                    "name": "compare_socialblade_creators",
                    "arguments": {
                        "handles": ["@mkbhd"],
                        "platform": "youtube",
                        "maxProfiles": 3,
                        "maxTotalChargeUsd": 0.1,
                    },
                },
            },
            token="test-token",
            http_post=fake_post,
        )
        self.assertFalse(resp["result"]["isError"])
        self.assertEqual(seen["auth"], "Bearer test-token")
        self.assertIn("maxTotalChargeUsd=0.1", str(seen["url"]))
        summary = resp["result"]["structuredContent"]
        self.assertEqual(summary["totalCreators"], 3)
        self.assertEqual(summary["audienceMin"], 11279971.0)
        self.assertEqual(summary["audienceMedian"], 21500000.0)
        self.assertEqual(summary["audienceMax"], 162900000.0)

    def test_bundle_metadata_and_json_files(self) -> None:
        server_json = json.loads((REPO_ROOT / "server.json").read_text(encoding="utf-8"))
        self.assertEqual(server_json["name"], "io.github.benthepythondev00/socialblade-scraper")
        self.assertEqual(server_json["websiteUrl"], mcp.ACTOR_URL)
        self.assertEqual(server_json["version"], "1.0.0")
        schema = json.loads((REPO_ROOT / "schema.jsonld").read_text(encoding="utf-8"))
        self.assertEqual(schema["@context"], "https://schema.org")
        self.assertEqual(schema["@graph"][0]["@type"], "SoftwareSourceCode")


if __name__ == "__main__":
    unittest.main()
