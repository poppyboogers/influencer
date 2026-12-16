"""
Voice commands for games: hears a phrase on the microphone, presses the bound key in the game in
front and answers with a clip from the chosen voice pack. Everything runs on this PC.

    python voice_keys.py                 listen, press keys only while a game is focused
    python voice_keys.py --dry-run       listen, print what would be pressed, press nothing
    python voice_keys.py --any-window    press keys in whatever window is focused (Notepad test)
    python voice_keys.py --text          type phrases instead of speaking them (implies --dry-run)
    python voice_keys.py --wav FILE      recognise a 16 kHz mono WAV instead of the microphone
    python voice_keys.py --list-devices  show microphones and speakers
    python voice_keys.py --pack NAME     use another voice pack from packs/
    python voice_keys.py --game NAME     use one game's phrases only (part of its name is enough)

Settings and Star Citizen's phrases are in commands.json; other games' are in games/ (see its README). Voice clips are packs/<pack>/audio/<event>_<n>.mp3.
"""

from __future__ import annotations

import argparse
import ctypes
import json
import queue
import random
import sys
import threading
import time
import wave
from ctypes import wintypes
from pathlib import Path

HERE = Path(__file__).resolve().parent
MODEL_DIR = HERE / "models" / "vosk-model-small-en-us-0.15"
SAMPLE_RATE = 16000

# --------------------------------------------------------------------------------------------
# Pressing keys. Games read hardware scan codes, not ordinary simulated typing, so every press
# is sent as a scan code and held for a moment.
# --------------------------------------------------------------------------------------------

user32 = ctypes.WinDLL("user32", use_last_error=True)
kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)

ULONG_PTR = ctypes.c_size_t


class MOUSEINPUT(ctypes.Structure):
    _fields_ = [("dx", wintypes.LONG), ("dy", wintypes.LONG), ("mouseData", wintypes.DWORD),
                ("dwFlags", wintypes.DWORD), ("time", wintypes.DWORD), ("dwExtraInfo", ULONG_PTR)]


class KEYBDINPUT(ctypes.Structure):
    _fields_ = [("wVk", wintypes.WORD), ("wScan", wintypes.WORD), ("dwFlags", wintypes.DWORD),
                ("time", wintypes.DWORD), ("dwExtraInfo", ULONG_PTR)]


class _INPUTUNION(ctypes.Union):
    _fields_ = [("mi", MOUSEINPUT), ("ki", KEYBDINPUT)]


class INPUT(ctypes.Structure):
    _fields_ = [("type", wintypes.DWORD), ("u", _INPUTUNION)]


user32.SendInput.argtypes = (wintypes.UINT, ctypes.POINTER(INPUT), ctypes.c_int)
user32.SendInput.restype = wintypes.UINT

KEYEVENTF_EXTENDEDKEY, KEYEVENTF_KEYUP, KEYEVENTF_SCANCODE = 0x1, 0x2, 0x8

# name -> (scan code, extended)
SCAN: dict[str, tuple[int, bool]] = {
    "esc": (0x01, False), "backspace": (0x0E, False), "tab": (0x0F, False), "enter": (0x1C, False),
    "space": (0x39, False), "[": (0x1A, False), "]": (0x1B, False), ",": (0x33, False), ".": (0x34, False),
    "lshift": (0x2A, False), "rshift": (0x36, False), "lctrl": (0x1D, False), "rctrl": (0x1D, True),
    "lalt": (0x38, False), "ralt": (0x38, True),
    "up": (0x48, True), "down": (0x50, True), "left": (0x4B, True), "right": (0x4D, True),
    "f11": (0x57, False), "f12": (0x58, False),
}
for _i, _c in enumerate("1234567890"):
    SCAN[_c] = (0x02 + _i, False)
for _row, _start in (("qwertyuiop", 0x10), ("asdfghjkl", 0x1E), ("zxcvbnm", 0x2C)):
    for _i, _c in enumerate(_row):
        SCAN[_c] = (_start + _i, False)
for _i in range(10):
    SCAN[f"f{_i + 1}"] = (0x3B + _i, False)

# name -> (down flag, up flag)
MOUSE = {"mouse_left": (0x0002, 0x0004), "mouse_right": (0x0008, 0x0010), "mouse_middle": (0x0020, 0x0040)}


def _send(inp: INPUT) -> None:
    if user32.SendInput(1, ctypes.byref(inp), ctypes.sizeof(INPUT)) != 1:
        raise OSError(f"SendInput was refused (error {ctypes.get_last_error()}); "
                      "if the game runs as administrator, this must too")


def _key(name: str, down: bool) -> None:
    if name in MOUSE:
        inp = INPUT(type=0)
        inp.u.mi = MOUSEINPUT(0, 0, 0, MOUSE[name][0 if down else 1], 0, 0)
    else:
        scan, extended = SCAN[name]
        flags = KEYEVENTF_SCANCODE | (KEYEVENTF_EXTENDEDKEY if extended else 0) | (0 if down else KEYEVENTF_KEYUP)
        inp = INPUT(type=1)
        inp.u.ki = KEYBDINPUT(0, scan, flags, 0, 0)
    _send(inp)


def parse_combo(combo: str) -> list[str]:
    parts = [p.strip().lower() for p in combo.split("+")]
    for p in parts:
        if p not in SCAN and p not in MOUSE:
            raise ValueError(f'unknown key "{p}" in "{combo}"')
    return parts


def press(combo: str, hold: float) -> None:
    """Modifiers down, key down, wait, then everything up in reverse."""
    parts = parse_combo(combo)
    done: list[str] = []
    try:
        for p in parts:
            _key(p, True)
            done.append(p)
            time.sleep(0.03)
        time.sleep(hold)
    finally:
        for p in reversed(done):
            _key(p, False)
            time.sleep(0.03)


# --------------------------------------------------------------------------------------------
# Is the game the focused window?
# --------------------------------------------------------------------------------------------

user32.GetForegroundWindow.restype = wintypes.HWND
kernel32.OpenProcess.restype = wintypes.HANDLE
kernel32.OpenProcess.argtypes = (wintypes.DWORD, wintypes.BOOL, wintypes.DWORD)
kernel32.QueryFullProcessImageNameW.argtypes = (wintypes.HANDLE, wintypes.DWORD, wintypes.LPWSTR,
                                                ctypes.POINTER(wintypes.DWORD))
kernel32.CloseHandle.argtypes = (wintypes.HANDLE,)


def focused_window() -> tuple[str, str]:
    """(window title, full program path) of the focused window; the path is '' if it cannot be read."""
    hwnd = user32.GetForegroundWindow()
    if not hwnd:
        return "", ""
    title = ctypes.create_unicode_buffer(512)
    user32.GetWindowTextW(hwnd, title, 512)
    pid = wintypes.DWORD()
    user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
    name = ""
    handle = kernel32.OpenProcess(0x1000, False, pid.value)  # PROCESS_QUERY_LIMITED_INFORMATION
    if handle:
        buf = ctypes.create_unicode_buffer(1024)
        size = wintypes.DWORD(1024)
        if kernel32.QueryFullProcessImageNameW(handle, 0, buf, ctypes.byref(size)):
            name = buf.value
        kernel32.CloseHandle(handle)
    return title.value, name


class Game:
    """Which windows a set of phrases belongs to: the "game" part of a file in games/."""

    def __init__(self, info: dict):
        self.name: str = info["name"]
        self.process = [p.lower() for p in info.get("process", [])]
        self.title = info.get("window_title", "").strip().lower()
        self.folders = [f.lower() for f in info.get("folders", [])]
        self.never = [f.lower() for f in info.get("never", [])]

    def matches(self, title: str, path: str) -> bool:
        if not path:
            # An anti-cheat can hide the program name: fall back to the exact window title.
            return bool(self.title) and title.strip().lower() == self.title
        path = path.lower()
        if self.process:
            return Path(path).name in self.process
        return any(f in path for f in self.folders) and not any(f in path for f in self.never)


# --------------------------------------------------------------------------------------------
# Voice pack: clips named <event>_<n>.mp3, one picked at random per activation.
# --------------------------------------------------------------------------------------------

class VoicePack:
    def __init__(self, pack: str, settings: dict):
        self.dir = HERE / "packs" / pack
        if not self.dir.is_dir():
            raise SystemExit(f'No voice pack "{pack}" in {HERE / "packs"}')
        lines_file = self.dir / "lines.json"
        data = json.loads(lines_file.read_text(encoding="utf-8")) if lines_file.exists() else {}
        self.lines: dict[str, list[str]] = {**data.get("events", {}), **data.get("extra_events", {})}
        self.name = data.get("name", pack)
        self.settings = settings
        self.last: dict[str, Path] = {}
        self.last_played: dict[str, float] = {}
        self.busy_until = 0.0
        self.busy_priority = False
        self.lock = threading.Lock()

    def clips(self, event: str) -> list[Path]:
        audio = self.dir / "audio"
        return sorted(p for ext in ("mp3", "wav", "ogg") for p in audio.glob(f"{event}_*.{ext}"))

    def count(self) -> tuple[int, int]:
        have = sum(1 for e, ls in self.lines.items() for i in range(len(ls)) if self._has(e, i + 1))
        return have, sum(len(ls) for ls in self.lines.values())

    def _has(self, event: str, n: int) -> bool:
        return any((self.dir / "audio" / f"{event}_{n}.{ext}").exists() for ext in ("mp3", "wav", "ogg"))

    def say(self, event: str | None, priority: bool = False, cooldown: float = 0.0) -> str:
        """Play one clip for the event. Returns a note for the console."""
        if not event:
            return ""
        now = time.monotonic()
        with self.lock:
            if cooldown and now - self.last_played.get(event, -1e9) < cooldown:
                return "(quiet: said recently)"
            if now < self.busy_until and self.busy_priority and not priority:
                return "(quiet: an emergency line is playing)"
            self.last_played[event] = now
            clips = self.clips(event)
            if not clips:
                text = random.choice(self.lines[event]) if self.lines.get(event) else event
                if self.settings.get("beep_when_no_clip", True):
                    threading.Thread(target=_beep, daemon=True).start()
                return f'(no clip yet) "{text}"'
            choices = [c for c in clips if c != self.last.get(event)] or clips
            clip = random.choice(choices)
            self.last[event] = clip
            try:
                import sounddevice as sd
                import soundfile as sf
                data, rate = sf.read(str(clip), dtype="float32")
                volume = float(self.settings.get("volume", 1.0))
                if volume != 1.0:
                    data = data * volume
                sd.play(data, rate, device=self.settings.get("output_device"))
                self.busy_until = now + len(data) / rate
                self.busy_priority = priority
            except Exception as error:  # a broken clip must never stop the key press
                return f"(could not play {clip.name}: {error})"
            return f"[{clip.name}]"


def _beep() -> None:
    try:
        import winsound
        winsound.Beep(880, 90)
    except Exception:
        pass


# --------------------------------------------------------------------------------------------
# Commands
# --------------------------------------------------------------------------------------------

class Commands:
    def __init__(self, config: dict, settings: dict, game: Game, pack: VoicePack, dry_run: bool, any_window: bool):
        self.settings = settings
        self.game = game
        self.pack = pack
        self.dry_run = dry_run
        self.any_window = any_window
        self.listening = True
        self.states: dict[str, str] = {}  # e.g. {"power": "on"}; a switch not listed here is unknown
        self.last_fired = -1e9
        self.actions: queue.Queue = queue.Queue()
        wake = self.settings.get("wake_word", "").strip().lower()
        prefix = f"{wake} " if wake else ""
        self.by_phrase: dict[str, dict] = {}
        self.meta: dict[str, object] = {}
        for command in config["commands"]:
            if not command.get("enabled", True):
                continue
            parse_combo(command["key"])  # fail now, not mid-flight
            for phrase in command["say"]:
                self._add(prefix + phrase.lower(), command)
        for phrase, action in config.get("meta", {}).items():
            key = prefix + phrase.lower()
            if key in self.by_phrase:
                raise SystemExit(f'"{phrase}" is both a command and a meta phrase for {game.name}')
            self.meta[key] = action
        threading.Thread(target=self._worker, daemon=True).start()

    def _add(self, phrase: str, command: dict) -> None:
        if phrase in self.by_phrase:
            raise SystemExit(f'The phrase "{phrase}" is used by two commands for {self.game.name}')
        self.by_phrase[phrase] = command

    @property
    def phrases(self) -> list[str]:
        return [*self.by_phrase, *self.meta]

    def _worker(self) -> None:
        while True:
            combo, hold = self.actions.get()
            try:
                press(combo, hold)
            except Exception as error:
                log(f"  key press failed: {error}")

    def handle(self, phrase: str, confidence: float = 1.0) -> None:
        phrase = phrase.strip().lower()
        if phrase in self.meta:
            self._meta(phrase, self.meta[phrase])
            return
        command = self.by_phrase.get(phrase)
        if command is None:
            return
        if not self.listening:
            log(f'heard "{phrase}"  ->  ignored (listening is paused; say "start listening")')
            return
        if confidence < self.settings["min_confidence"]:
            log(f'heard "{phrase}"  ->  ignored (not sure enough: {confidence:.2f})')
            return
        now = time.monotonic()
        if now - self.last_fired < self.settings["command_gap_seconds"]:
            log(f'heard "{phrase}"  ->  ignored (too soon after the last command)')
            return
        if not self.dry_run and not self.any_window:
            title, path = focused_window()
            if not self.game.matches(title, path):
                log(f'heard "{phrase}"  ->  ignored ({self.game.name} is not the focused window: "{title[:40]}")')
                return

        state = command.get("state")
        if state and self.states.get(state[0]) == state[1]:
            said = self.pack.say(command.get("already"), command.get("priority", False))
            log(f'heard "{phrase}"  ->  no key: {state[0]} is already {state[1]}  {said}')
            self.last_fired = now
            return

        hold = float(command.get("hold", self.settings["tap_seconds"]))
        if self.dry_run:
            pressed = f'would press {command["key"]}'
        else:
            self.actions.put((command["key"], hold))
            pressed = f'pressed {command["key"]}'
        if "hold" in command:
            pressed += f" (held {hold:g}s)"
        if state:
            self.states[state[0]] = state[1]
            pressed += f"; {state[0]} is now {state[1]}"
        said = self.pack.say(command.get("event"), command.get("priority", False), command.get("audio_cooldown", 0))
        log(f'heard "{phrase}"  ->  {pressed}  {said}')
        self.last_fired = now

    def _meta(self, phrase: str, action: object) -> None:
        if action == "pause":
            self.listening = False
            log(f'heard "{phrase}"  ->  listening paused')
        elif action == "resume":
            self.listening = True
            log(f'heard "{phrase}"  ->  listening again')
        elif isinstance(action, list) and len(action) == 2:
            self.states[action[0]] = action[1]
            log(f'heard "{phrase}"  ->  no key: noted that {action[0]} is {action[1]}')
        threading.Thread(target=_beep, daemon=True).start()


def log(text: str) -> None:
    print(f"{time.strftime('%H:%M:%S')}  {text}", flush=True)


# --------------------------------------------------------------------------------------------
# Listening
# --------------------------------------------------------------------------------------------

def load_model():
    import vosk
    vosk.SetLogLevel(-1)
    if not MODEL_DIR.is_dir():
        raise SystemExit(f"Speech model not found at {MODEL_DIR}")
    return vosk.Model(str(MODEL_DIR))


def make_recognizer(model, phrases: list[str]):
    import vosk
    unknown = sorted({w for p in phrases for w in p.split() if model.vosk_model_find_word(w) < 0})
    if unknown:
        log(f"WARNING: the speech model does not know these words, so their phrases cannot be heard: {', '.join(unknown)}")
    # Only these phrases can be recognised; anything else comes out as [unk].
    recognizer = vosk.KaldiRecognizer(model, SAMPLE_RATE, json.dumps([*phrases, "[unk]"]))
    recognizer.SetWords(True)
    return recognizer


def result_phrase(raw: str) -> tuple[str, float]:
    result = json.loads(raw)
    text = result.get("text", "").strip()
    words = result.get("result") or []
    confidence = min((w.get("conf", 1.0) for w in words), default=1.0)
    return text, confidence


def find_microphone(wanted):
    """The microphone whose name contains the given text (a number is used as it is); None = Windows' default."""
    if not isinstance(wanted, str):
        return wanted
    import sounddevice as sd
    for index, device in enumerate(sd.query_devices()):
        # hostapi 0 is the Windows interface that converts to the sample rate asked for.
        if device["max_input_channels"] > 0 and device["hostapi"] == 0 and wanted.lower() in device["name"].lower():
            return index
    log(f'WARNING: no microphone called "{wanted}" was found; using the Windows default')
    return None


def listen_microphone(games: list[Commands]) -> None:
    """Listens for the phrases of whichever game is in front; between games the last one's stay loaded."""
    import sounddevice as sd
    model = load_model()
    recognizers = [make_recognizer(model, g.phrases) for g in games]
    audio: queue.Queue = queue.Queue()

    def on_audio(data, frames, when, status) -> None:
        audio.put(bytes(data))

    device = find_microphone(games[0].settings.get("input_device"))
    with sd.RawInputStream(samplerate=SAMPLE_RATE, blocksize=1600, dtype="int16", channels=1,
                           device=device, callback=on_audio) as stream:
        name = sd.query_devices(stream.device, "input")["name"]
        log(f"Listening on: {name}")
        log("Ctrl+C to quit.")
        current = 0
        log(f"Phrases: {games[current].game.name}")
        looked = 0.0
        while True:
            data = audio.get()
            if len(games) > 1 and time.monotonic() - looked > 0.5:
                looked = time.monotonic()
                window = focused_window()
                found = next((i for i, g in enumerate(games) if g.game.matches(*window)), current)
                if found != current:
                    current = found
                    recognizers[current].Reset()
                    log(f"Phrases: {games[current].game.name} ({window[0][:40]})")
            if recognizers[current].AcceptWaveform(data):
                text, confidence = result_phrase(recognizers[current].Result())
                if text and "[unk]" not in text:
                    games[current].handle(text, confidence)


def listen_wav(commands: Commands, path: str) -> None:
    recognizer = make_recognizer(load_model(), commands.phrases)
    with wave.open(path, "rb") as wav:
        if wav.getframerate() != SAMPLE_RATE or wav.getnchannels() != 1 or wav.getsampwidth() != 2:
            raise SystemExit("The WAV must be 16 kHz, mono, 16-bit")
        while True:
            data = wav.readframes(1600)
            if not data:
                break
            if recognizer.AcceptWaveform(data):
                text, confidence = result_phrase(recognizer.Result())
                if text and "[unk]" not in text:
                    commands.handle(text, confidence)
                    commands.last_fired = -1e9  # a file plays faster than real time: no gap between commands
    text, confidence = result_phrase(recognizer.FinalResult())
    if text and "[unk]" not in text:
        commands.handle(text, confidence)
    time.sleep(0.2)


def listen_text(commands: Commands) -> None:
    log("Type a phrase and press Enter (blank line to quit).")
    for line in sys.stdin:
        if not line.strip():
            break
        if line.strip().lower() not in commands.phrases:
            log(f'"{line.strip()}" is not a phrase for {commands.game.name}')
        commands.handle(line)
        commands.last_fired = -1e9


def main() -> None:
    parser = argparse.ArgumentParser(description="Voice commands that press keys in games.")
    parser.add_argument("--dry-run", action="store_true", help="print what would be pressed; press nothing")
    parser.add_argument("--any-window", action="store_true", help="press keys in whatever window is focused")
    parser.add_argument("--text", action="store_true", help="type phrases instead of speaking (implies --dry-run)")
    parser.add_argument("--wav", help="recognise a 16 kHz mono WAV file instead of the microphone")
    parser.add_argument("--pack", help="voice pack folder name under packs/")
    parser.add_argument("--game", help="use one game's phrases only (part of its name is enough)")
    parser.add_argument("--list-devices", action="store_true")
    args = parser.parse_args()

    if args.list_devices:
        import sounddevice as sd
        print(sd.query_devices())
        return

    config = json.loads((HERE / "commands.json").read_text(encoding="utf-8"))
    settings = config["settings"]
    pack = VoicePack(args.pack or settings["voice_pack"], settings)
    # Star Citizen first, then the games with a file of their own, then the one for any other game.
    sources = [(Game({"name": "Star Citizen", "process": [settings["game_process"]], "window_title": settings["game_window_title"]}), config)]
    for file in (HERE / "games").glob("*.json"):
        data = json.loads(file.read_text(encoding="utf-8"))
        sources.append((Game(data["game"]), data))
    sources.sort(key=lambda source: not source[0].process)
    if args.game:
        sources = [source for source in sources if args.game.lower() in source[0].name.lower()]
        if not sources:
            raise SystemExit(f'No game called "{args.game}" in commands.json or games/')
    games = [Commands(data, settings, game, pack, dry_run=args.dry_run or args.text, any_window=args.any_window)
             for game, data in sources]
    commands = games[0]

    have, total = pack.count()
    log(f"Voice pack: {pack.name} ({have} of {total} clips recorded)")
    log("Command phrases: " + ", ".join(f"{g.game.name} {len(g.by_phrase)}" for g in games) + (f', wake word "{settings["wake_word"]}"' if settings.get("wake_word") else ""))
    if commands.dry_run:
        log("DRY RUN: no keys will be pressed.")
    elif args.any_window:
        log("ANY WINDOW: keys go to whatever window is focused.")

    try:
        if args.text:
            listen_text(commands)
        elif args.wav:
            listen_wav(commands, args.wav)
        else:
            listen_microphone(games)
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
