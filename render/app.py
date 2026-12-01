import io
import os
import json
import tempfile
import threading
import importlib
from pathlib import Path

import requests
from flask import Flask, request, jsonify

from rg_converters import detect
from rg_converters.format import sus
from rg_converters.format.sonolus_leveldata import next_sekai
import sekaiworld.scores.render as render_module

SECRET = os.environ["RENDER_SECRET"]
APP_ID = os.environ["DISCORD_APP_ID"]
MAX_BYTES = 9_500_000

# ---------- RENDERER LABEL ----------

OLD_LABEL = "Chart drawn by sbuga.com"
NEW_LABEL = "drawn by XX! bot"

pkg_dir = Path(render_module.__file__).parent

for f in pkg_dir.rglob("*.py"):
    try:
        s = f.read_text(encoding="utf-8")
    except Exception:
        continue

    if OLD_LABEL in s:
        f.write_text(
            s.replace(OLD_LABEL, NEW_LABEL),
            encoding="utf-8"
        )
        print("patched label in", f)

render_module = importlib.reload(render_module)
ChartRenderer = render_module.ChartRenderer
load_sus = render_module.load_sus

app = Flask(__name__)
render_lock = threading.Lock()


# ---------- CHART RENDERER ----------

def download(url, path):
    r = requests.get(url, timeout=60)
    r.raise_for_status()
    path.write_bytes(r.content)


def encode_png(img):
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)

    scale = 1.0

    while buf.tell() > MAX_BYTES and scale > 0.3:
        scale *= 0.8

        small = img.resize((
            int(img.width * scale),
            int(img.height * scale)
        ))

        buf = io.BytesIO()
        small.save(buf, format="PNG", optimize=True)

    return buf.getvalue()


def render_chart(chart_url, title, jacket_url, difficulty):
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)

        level_path = tmp / "chart.dat"
        jacket_path = tmp / "jacket.png"
        sus_path = tmp / "chart.sus"

        download(chart_url, level_path)

        raw = level_path.read_bytes()
        formats = detect(raw)

        if "next_sekai" not in formats:
            raise ValueError(
                f"Unexpected chart format: {formats}"
            )

        score = next_sekai.load(
            raw,
            next_sekai.ImportOptions(
                error_on_unsupported_feature=False
            )
        )

        sus_text, _ = sus.dumps(
            score,
            sus.ExportOptions(allow_layers=True)
        )

        sus_path.write_text(
            sus_text,
            encoding="utf-8"
        )

        kwargs = {}

        if jacket_url:
            download(jacket_url, jacket_path)
            kwargs["jacket"] = str(jacket_path)

        render_score, bar_lengths = load_sus(
            str(sus_path)
        )

        renderer = ChartRenderer(
            render_score,
            title=title,
            difficulty=difficulty.lower(),
            bar_lengths=bar_lengths,
            **kwargs,
        )

        return encode_png(renderer.render())


# ---------- RENDER JOB ----------

def job(p):
    hook = (
        f"https://discord.com/api/v10/webhooks/"
        f"{APP_ID}/{p['token']}/messages/@original"
    )

    try:
        with render_lock:
            png = render_chart(
                p["chart_url"],
                p["title"],
                p.get("jacket_url"),
                p.get("difficulty") or "MASTER"
            )

        raw_color = p.get("embed_color")

        try:
            color = (
                int(raw_color, 0)
                if isinstance(raw_color, str)
                else int(raw_color)
            )
        except (TypeError, ValueError):
            color = 0x808080

        embed = {
            "title": (
                p.get("embed_title") or p["title"]
            ).replace("**", ""),
            "color": color,
            "image": {
                "url": "attachment://chart.png"
            }
        }

        charter = (
            p.get("charter")
            or p.get("embed_footer")
        )

        if charter:
            embed["footer"] = {
                "text": str(charter)
            }

        payload = {
            "embeds": [embed],
            "attachments": [
                {
                    "id": 0,
                    "filename": "chart.png"
                }
            ]
        }

        r = requests.patch(
            hook,
            data={
                "payload_json": json.dumps(payload)
            },
            files={
                "files[0]": (
                    "chart.png",
                    png,
                    "image/png"
                )
            },
            timeout=90,
        )

        r.raise_for_status()

    except Exception as e:
        requests.patch(
            hook,
            json={
                "content": f"Render failed: {str(e)}"[:1900],
                "embeds": []
            },
            timeout=30
        )


# ---------- HTTP ENDPOINTS ----------

def handle_render():
    if request.headers.get(
        "authorization"
    ) != f"Bearer {SECRET}":
        return jsonify(error="unauthorized"), 401

    threading.Thread(
        target=job,
        args=(request.get_json(),),
        daemon=True
    ).start()

    return jsonify(ok=True), 202


@app.route("/render", methods=["POST"])
def render():
    return handle_render()


@app.route("/", methods=["GET", "POST"])
def root():
    if request.method == "POST":
        return handle_render()

    return jsonify(ok=True)


# ---------- DISCORD ROOM GATEWAY ----------

import asyncio
import discord
import re

BOT_TOKEN = os.getenv("BOT_TOKEN")
ROOM_RELAY_SECRET = os.getenv("ROOM_RELAY_SECRET")

WORKER_URL = (
    "https://axxia163292.axxia163292.workers.dev"
    "/room-message"
)

intents = discord.Intents.default()
intents.message_content = True

client = discord.Client(intents=intents)
room_locks = {}


@client.event
async def on_ready():
    print(
        f"Room Gateway connected as {client.user}",
        flush=True
    )


@client.event
async def on_message(message):
    if message.author.bot or not message.guild:
        return

    if not re.match(
        r"^%rm(?:\s|$)",
        message.content.strip(),
        re.I
    ):
        return

    print(
        f"Room shortcut received in {message.channel.id}",
        flush=True
    )

    lock = room_locks.setdefault(
        message.channel.id,
        asyncio.Lock()
    )

    async with lock:
        try:
            response = await asyncio.to_thread(
                requests.post,
                WORKER_URL,
                headers={
                    "Authorization":
                        f"Bearer {ROOM_RELAY_SECRET}"
                },
                json={
                    "channel_id": str(message.channel.id),
                    "guild_id": str(message.guild.id),
                    "content": message.content
                },
                timeout=25
            )

            result = response.json()

            print(
                f"Room relay status: {response.status_code}",
                flush=True
            )

            if not response.ok:
                await message.reply(
                    result.get(
                        "error",
                        "Room update failed."
                    ),
                    mention_author=False,
                    allowed_mentions=discord.AllowedMentions.none()
                )

        except Exception as e:
            print(
                f"Room Gateway error: {e}",
                flush=True
            )


def start_room_gateway():
    try:
        client.run(BOT_TOKEN)

    except Exception as e:
        print(
            f"Gateway startup error: {e}",
            flush=True
        )


if BOT_TOKEN and ROOM_RELAY_SECRET:
    threading.Thread(
        target=start_room_gateway,
        daemon=True
    ).start()

else:
    print(
        "Room Gateway disabled: missing environment variables",
        flush=True
    )