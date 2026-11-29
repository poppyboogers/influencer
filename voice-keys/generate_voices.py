"""
Makes the voice clips for a pack with ElevenLabs, and remembers which lines are already made.

    python generate_voices.py                      show what is missing and what it would cost; makes nothing
    python generate_voices.py --status             every line, marked made or missing
    python generate_voices.py --go                 generate the missing clips
    python generate_voices.py --go --events power_on power_off
    python generate_voices.py --go --max 6         stop after 6 clips
    python generate_voices.py --prune              move clips whose line was removed or reworded to audio/unused/
    python generate_voices.py --pack NAME ...      another pack under packs/

Where things are kept:
    packs/<pack>/lines.json       the lines; refreshed from the pack's "source" markdown file on every run
    packs/<pack>/generated.json   the record: one entry per clip with the exact text it was made from
    generation_budget.json        how many generations have been used against the owner's limit

A line counts as made when the record holds a clip for the same event, the same text and the same
voice, and that clip is still on disk. Renumbering or reordering lines never causes a repeat;
rewording a line makes it a new line. --redo is the only way to make a line twice.

Every clip made is counted in generation_budget.json. When "used" reaches "limit" the script
stops. The limit is the owner's: it is only raised when they say so and by how much.

The key is read from ELEVENLABS_API_KEY in ../app/.env and is never printed.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
BUDGET_FILE = HERE / "generation_budget.json"
ENV_FILE = ROOT / "app" / ".env"
API = "https://api.elevenlabs.io/v1"
# Round-bracket stage directions are read aloud; square brackets are performed.
DIRECTIONS = re.compile(r"\((yawns|sighs|laughs|giggles|gasps)\)")


def api_key() -> str:
    for line in ENV_FILE.read_text(encoding="utf-8").splitlines():
        match = re.match(r"\s*ELEVENLABS_API_KEY\s*=\s*(.+)", line)
        if match:
            return match.group(1).strip().strip("\"'")
    raise SystemExit(f"No ELEVENLABS_API_KEY in {ENV_FILE}")


def read_json(path: Path, default=None):
    if not path.exists():
        return default
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path: Path, data) -> None:
    path.write_text(json.dumps(data, indent=1, ensure_ascii=False), encoding="utf-8")


def lines_from_markdown(path: Path) -> dict[str, list[str]]:
    """Each '**Event ID:** `id`' followed by a numbered list, up to the binding references."""
    events: dict[str, list[str]] = {}
    current = None
    for line in path.read_text(encoding="utf-8").splitlines():
        match = re.search(r"\*\*Event ID:\*\*\s*`([^`]+)`", line)
        if match:
            current = match.group(1)
            events.setdefault(current, [])
            continue
        if line.startswith("## Binding"):
            current = None
        match = re.match(r"\s*\d+\.\s+(.*\S)", line)
        if match and current:
            events[current].append(DIRECTIONS.sub(r"[\1]", match.group(1).replace("---", "—")))
    return events


def sync_from_source(pack: dict, pack_file: Path) -> None:
    source = ROOT / pack["source"] if pack.get("source") else None
    if not source or not source.exists():
        return
    events = lines_from_markdown(source)
    if not events:
        raise SystemExit(f"No lines found in {source}: not touching {pack_file.name}")
    extra = {k: v for k, v in pack.get("extra_events", {}).items() if k not in events}
    if events != pack["events"] or extra != pack.get("extra_events", {}):
        pack["events"], pack["extra_events"] = events, extra
        write_json(pack_file, pack)
        print(f"Lines refreshed from {pack['source']}")


def clip_number(name: str) -> int:
    match = re.search(r"_(\d+)\.\w+$", name)
    return int(match.group(1)) if match else 0


def synthesize(key: str, pack: dict, text: str) -> bytes:
    body = {"text": text, "model_id": pack["model_id"]}
    if pack.get("voice_settings"):
        body["voice_settings"] = pack["voice_settings"]
    request = urllib.request.Request(
        f"{API}/text-to-speech/{pack['voice_id']}?output_format=mp3_44100_128",
        data=json.dumps(body).encode("utf-8"),
        headers={"xi-api-key": key, "Content-Type": "application/json", "Accept": "audio/mpeg"},
    )
    with urllib.request.urlopen(request, timeout=120) as response:
        return response.read()


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate voice pack clips with ElevenLabs.")
    parser.add_argument("--pack", default=None)
    parser.add_argument("--go", action="store_true", help="actually generate (without it, only a preview)")
    parser.add_argument("--status", action="store_true", help="list every line, made or missing")
    parser.add_argument("--events", nargs="*", help="only these event ids")
    parser.add_argument("--max", type=int, default=None, help="generate at most this many clips this run")
    parser.add_argument("--redo", action="store_true", help="make the chosen lines again even though they exist")
    parser.add_argument("--prune", action="store_true", help="move clips with no matching line to audio/unused/")
    args = parser.parse_args()

    pack_name = args.pack or read_json(HERE / "commands.json")["settings"]["voice_pack"]
    pack_dir = HERE / "packs" / pack_name
    pack_file = pack_dir / "lines.json"
    record_file = pack_dir / "generated.json"
    audio_dir = pack_dir / "audio"
    audio_dir.mkdir(exist_ok=True)
    pack = read_json(pack_file)
    sync_from_source(pack, pack_file)
    record: dict[str, dict] = read_json(record_file, {})
    voice = pack["voice_id"]

    all_events = {**pack["events"], **pack.get("extra_events", {})}
    events = all_events
    if args.events:
        unknown = [e for e in args.events if e not in all_events]
        if unknown:
            raise SystemExit(f"Unknown event ids: {', '.join(unknown)}")
        events = {e: all_events[e] for e in args.events}

    # Which clip, if any, already holds each line.
    made: dict[tuple[str, str], str] = {}
    for name, entry in record.items():
        if entry.get("voice_id") == voice and (audio_dir / name).exists():
            made.setdefault((entry["event"], entry["text"]), name)

    wanted = {(event, text) for event, lines in all_events.items() for text in lines}
    orphans = sorted(name for name, entry in record.items()
                     if (audio_dir / name).exists() and (entry["event"], entry["text"]) not in wanted)
    unrecorded = sorted(p.name for p in audio_dir.glob("*.mp3") if p.name not in record)

    todo: list[tuple[str, str]] = []
    for event, lines in events.items():
        for text in dict.fromkeys(lines):  # the same sentence twice under one event is one clip
            if args.redo or (event, text) not in made:
                todo.append((event, text))
    if args.max is not None:
        todo = todo[: args.max]

    budget = read_json(BUDGET_FILE)
    if budget is None:
        raise SystemExit(f"{BUDGET_FILE.name} is missing: refusing to generate without a limit")
    left = budget["limit"] - budget["used"]
    total = sum(len(dict.fromkeys(lines)) for lines in events.values())
    print(f'Pack: {pack["name"]}   voice id: {voice or "(not set)"}   model: {pack["model_id"]}')
    print(f"Lines: {total}   already made: {total - len(todo) if not args.redo else 0}   to make: {len(todo)} "
          f"({sum(len(text) for _, text in todo)} characters)")
    print(f'Generation limit: {budget["used"]} used of {budget["limit"]}, {left} left')
    if orphans:
        print(f"Clips whose line was removed or reworded ({len(orphans)}; they still play until pruned): {', '.join(orphans)}")
    if unrecorded:
        print(f"Clips on disk that are not in the record ({len(unrecorded)}): {', '.join(unrecorded)}")

    if args.prune:
        unused = audio_dir / "unused"
        unused.mkdir(exist_ok=True)
        for name in orphans:
            (audio_dir / name).replace(unused / name)
        print(f"Moved {len(orphans)} clips to {unused}")
        return

    if args.status:
        for event, lines in events.items():
            for text in dict.fromkeys(lines):
                print(f"  {made.get((event, text), '-- missing --'):28} {event}: {text}")
        return
    if not args.go:
        for event, text in todo:
            print(f"  {event}: {text}")
        print("Preview only. Add --go to generate.")
        return
    if not voice:
        raise SystemExit('Set "voice_id" in the pack\'s lines.json first.')
    if len(todo) > left:
        raise SystemExit(f"STOPPED: {len(todo)} clips wanted but only {left} generations are left under the limit "
                         f'of {budget["limit"]}. Ask the owner before raising "limit", and say by how much.')

    key = api_key()
    done = 0
    for event, text in todo:
        taken = [clip_number(n) for n in record if record[n]["event"] == event]
        taken += [clip_number(p.name) for p in audio_dir.glob(f"{event}_*.*") if re.fullmatch(rf"{re.escape(event)}_\d+\.\w+", p.name)]
        name = f"{event}_{max(taken, default=0) + 1}.mp3"
        try:
            audio = synthesize(key, pack, text)
        except urllib.error.HTTPError as error:
            print(f"FAILED on {event} (HTTP {error.code}): {error.read().decode('utf-8', 'replace')[:300]}")
            break
        if len(audio) < 1000:
            print(f"FAILED on {event}: the reply was not audio")
            break
        (audio_dir / name).write_bytes(audio)
        when = time.strftime("%Y-%m-%d %H:%M:%S")
        record[name] = {"event": event, "text": text, "voice_id": voice, "model_id": pack["model_id"], "when": when}
        budget["used"] += 1
        budget.setdefault("log", []).append({"when": when, "pack": pack_name, "clip": name, "characters": len(text)})
        # Both written after every clip, so a crash cannot lose the record or the count.
        write_json(record_file, record)
        write_json(BUDGET_FILE, budget)
        done += 1
        print(f"  {name}  ({len(audio) // 1024} KB)  {text}")
        time.sleep(0.3)
    print(f'Made {done} of {len(todo)}. Generation limit: {budget["used"]} used of {budget["limit"]}.')
    if done < len(todo):
        sys.exit(1)


if __name__ == "__main__":
    main()
