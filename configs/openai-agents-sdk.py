"""Connect OpenAI Agents SDK to the local SocialBlade Scraper MCP stdio server."""
import asyncio
import os
from agents import Agent, Runner
from agents.mcp import MCPServerStdio


async def main() -> None:
    token = os.environ["APIFY_TOKEN"]
    async with MCPServerStdio(
        params={
            "command": "node",
            "args": ["/ABSOLUTE/PATH/TO/apify-socialblade-scraper-mcp/src/server.mjs"],
            "env": {"APIFY_TOKEN": token},
        }
    ) as server:
        agent = Agent(
            name="SocialBlade Creator Analyst",
            instructions="Use the SocialBlade MCP tools to research YouTube, TikTok, Instagram, and Twitch creator statistics, grades, ranks, and 15-day growth history.",
            mcp_servers=[server],
        )
        result = await Runner.run(
            agent,
            "Compare @mkbhd on YouTube, khaby.lame on TikTok, and shroud on Twitch using compare_socialblade_creators and report audience size, grade, global rank, and 7-day gains.",
        )
        print(result.final_output)


if __name__ == "__main__":
    asyncio.run(main())
