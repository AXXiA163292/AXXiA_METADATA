# ---------- DISCORD ROOM GATEWAY ----------

import asyncio
import discord
import re

BOT_TOKEN = os.getenv("BOT_TOKEN")
ROOM_RELAY_SECRET = os.getenv("ROOM_RELAY_SECRET")

WORKER_URL = "https://axxia163292.axxia163292.workers.dev/room-message"

intents = discord.Intents.default()
intents.message_content = True

client = discord.Client(intents=intents)
room_locks = {}


@client.event
async def on_ready():
    print(f"Room Gateway connected as {client.user}", flush=True)


@client.event
async def on_message(message):
    if message.author.bot or not message.guild:
        return

    if not re.match(r"^%rm(?:\s|$)", message.content.strip(), re.I):
        return

    lock = room_locks.setdefault(
        message.channel.id, asyncio.Lock()
    )

    async with lock:
        try:
            response = await asyncio.to_thread(
                requests.post,
                WORKER_URL,
                headers={
                    "Authorization": f"Bearer {ROOM_RELAY_SECRET}"
                },
                json={
                    "channel_id": str(message.channel.id),
                    "guild_id": str(message.guild.id),
                    "content": message.content
                },
                timeout=25
            )

            result = response.json()

            if response.ok:
                try:
                    await message.add_reaction("✅")
                except discord.HTTPException:
                    pass
            elif result.get("error") != "This is not a configured co-op channel.":
                await message.reply(
                    result.get("error", "Room update failed."),
                    mention_author=False,
                    allowed_mentions=discord.AllowedMentions.none()
                )

        except Exception as e:
            print(f"Room Gateway error: {e}", flush=True)


def start_room_gateway():
    client.run(BOT_TOKEN)


if BOT_TOKEN and ROOM_RELAY_SECRET:
    threading.Thread(
        target=start_room_gateway,
        daemon=True
    ).start()