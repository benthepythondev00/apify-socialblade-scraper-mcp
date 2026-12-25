# Claude Code CLI Setup

## Option A: Local stdio MCP server (Node.js >= 18)

```bash
claude mcp add apify-socialblade-scraper \
  -e APIFY_TOKEN=YOUR_APIFY_TOKEN \
  -- node "/ABSOLUTE/PATH/TO/apify-socialblade-scraper-mcp/src/server.mjs"
```

## Option B: Local stdio MCP server (Python >= 3.10)

```bash
claude mcp add apify-socialblade-scraper \
  -e APIFY_TOKEN=YOUR_APIFY_TOKEN \
  -- python3 "/ABSOLUTE/PATH/TO/apify-socialblade-scraper-mcp/python/socialblade_apify_mcp.py"
```

## Option C: Hosted Apify MCP (Streamable HTTP, no local clone)

```bash
claude mcp add --transport http apify-socialblade-scraper \
  "https://mcp.apify.com/?actors=benthepythondev/socialblade-scraper" \
  --header "Authorization: Bearer YOUR_APIFY_TOKEN"
```
