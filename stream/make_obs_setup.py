"""
Writes the OBS profiles and scene collections "Vanduude Landscape" and "Vanduude Portrait".
Existing ones are left alone unless --replace is given (the old files are then kept as .bak-<time>).

    python make_obs_setup.py [--replace] [--config FOLDER]
"""
import argparse
import json
import os
import time
import uuid
from pathlib import Path

MIC = "{0.0.1.00000000}.{5EED1045-5470-4915-A011-EE494285E393}"  # HyperX Cloud Stinger 2 Wireless
AVATAR_PAGE = "http://localhost:5183/?character=vanduude&stream&key=alpha"  # key=alpha: see-through background
PICTURE = 1024  # the avatar page's picture is a square this size

LAYOUTS = {
    # game and avatar: x, y, width, height on the canvas
    "Landscape": {"canvas": (1920, 1080), "game": (0, 0, 1920, 1080), "avatar": (1476, 636, 420, 420)},
    "Portrait": {"canvas": (1080, 1920), "game": (0, 180, 1080, 810), "avatar": (110, 1010, 860, 860)},
}


def source(name, kind, settings, filters=(), **extra):
    return {"name": name, "uuid": str(uuid.uuid4()), "id": kind, "versioned_id": kind, "settings": settings,
            "mixers": 255 if "wasapi" in kind else 0, "volume": 1.0, "balance": 0.5, "enabled": True, "muted": False,
            "filters": list(filters), **extra}


def item(number, src, box, visible=True, fill=False, crop=(0, 0, 0, 0), locked=True):
    x, y, w, h = box
    left, top, right, bottom = crop
    return {"name": src["name"], "source_uuid": src["uuid"], "id": number, "visible": visible, "locked": locked,
            "rot": 0.0, "align": 5, "pos": {"x": float(x), "y": float(y)}, "scale": {"x": 1.0, "y": 1.0},
            "bounds_type": 3 if fill else 2, "bounds_align": 0, "bounds_crop": fill, "bounds": {"x": float(w), "y": float(h)},
            "crop_left": left, "crop_top": top, "crop_right": right, "crop_bottom": bottom, "scale_filter": "disable",
            "blend_method": "default", "blend_type": "normal"}


def collection(name, layout, avatar_page):
    fill = name.endswith("Portrait")  # the game fills its box and its sides are cut off
    backdrop = source("Backdrop", "color_source_v3", {"color": 0xFF1C0F0A, "width": layout["canvas"][0], "height": layout["canvas"][1]})
    game = source("Game", "game_capture", {"capture_mode": "any_fullscreen", "capture_cursor": True, "anti_cheat_hook": True})
    screen = source("Whole screen (only if Game stays black)", "monitor_capture",
                    {"method": 0, "monitor_id": "\\\\?\\DISPLAY#ACR0B0D#5&38aa5bd1&0&UID4352#{e6f07b5f-ee97-4a90-b076-33f57bf4eaa7}", "capture_cursor": True})
    # A browser inside OBS. It can only open the webcam when OBS is started with --enable-media-stream
    # (start-stream.ps1 does). Its sound goes to the PC's speakers, so Desktop Audio picks it up.
    avatar = source("Vanduude", "browser_source", {"url": avatar_page, "width": PICTURE, "height": PICTURE, "fps_custom": False,
                                                   "shutdown": False, "restart_when_active": False, "reroute_audio": False, "css": ""})
    sources = [backdrop, game, screen, avatar]
    items = [item(1, backdrop, (0, 0, *layout["canvas"])), item(2, game, layout["game"], fill=fill),
             item(3, screen, layout["game"], visible=False, fill=fill), item(4, avatar, layout["avatar"], locked=False)]
    scene = source("Stream", "scene", {"id_counter": 4, "custom_size": False, "items": items})
    return {"name": name, "DesktopAudioDevice1": source("Desktop Audio", "wasapi_output_capture", {"device_id": "default"}),
            "AuxAudioDevice1": source("Mic/Aux", "wasapi_input_capture", {"device_id": MIC}),
            "sources": [*sources, scene], "groups": [], "scene_order": [{"name": "Stream"}], "current_scene": "Stream",
            "current_program_scene": "Stream", "current_transition": "Fade", "transition_duration": 300, "transitions": [], "version": 2}


def profile(name, layout, videos):
    w, h = layout["canvas"]
    videos = str(videos).replace("\\", "\\\\")
    return f"""[General]
Name={name}

[Output]
Mode=Simple
Reconnect=true
RetryDelay=2
MaxRetries=25

[SimpleOutput]
FilePath={videos}
RecFormat2=hybrid_mp4
VBitrate=6000
ABitrate=160
StreamEncoder=nvenc
RecQuality=Stream
NVENCPreset2=p5
StreamAudioEncoder=aac
RecAudioEncoder=aac

[Video]
BaseCX={w}
BaseCY={h}
OutputCX={w}
OutputCY={h}
FPSType=0
FPSCommon=30
ColorFormat=NV12
ColorSpace=709
ColorRange=Partial

[Audio]
SampleRate=48000
ChannelSetup=Stereo
"""


def main():
    parser = argparse.ArgumentParser(description="Write the Vanduude OBS profiles and scenes.")
    parser.add_argument("--replace", action="store_true")
    parser.add_argument("--config", type=Path, default=Path(os.environ["APPDATA"]) / "obs-studio")
    parser.add_argument("--videos", type=Path, default=Path.home() / "Videos")
    parser.add_argument("--avatar-page", default=AVATAR_PAGE)
    args = parser.parse_args()

    def write(file, text):
        if file.exists():
            if not args.replace:
                print(f"kept as it is: {file}")
                return
            file.replace(file.with_name(f"{file.name}.bak-{time.strftime('%Y%m%d-%H%M%S')}"))
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(text, encoding="utf-8")
        print(f"wrote {file}")

    for layout_name, layout in LAYOUTS.items():
        name = f"Vanduude {layout_name}"
        folder = name.replace(" ", "_")
        write(args.config / "basic" / "scenes" / f"{folder}.json", json.dumps(collection(name, layout, args.avatar_page), indent=1))
        write(args.config / "basic" / "profiles" / folder / "basic.ini", profile(name, layout, args.videos))
        # The server address and stream key are typed into OBS itself (Settings > Stream).
        write(args.config / "basic" / "profiles" / folder / "service.json",
              json.dumps({"type": "rtmp_custom", "settings": {"server": "", "key": "", "use_auth": False}}))


if __name__ == "__main__":
    main()
