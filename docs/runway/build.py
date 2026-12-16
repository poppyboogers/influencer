"""Builds docs/runway/<gift>/ for every video scene (1,000 coins and up):
   start.png  the last picture of the gift's 3D lead-in, on black (from _source/seat-<lead>.png)
   end.png    the last picture of the clip, where one can be put together here (see END below)
   prompt.md  what to give Runway

Run from D:/Eli/influencer:  python docs/runway/build.py

_source/ holds pictures captured from the app (see README.md for how):
   start-<lead>.png      the stream view, held in a lead-in's pose, on green
   seat-<lead>.png       the same on a see-through background
   figure-<lead>.png     the whole figure, no seat, on a see-through background
"""
import math, os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter, map_coordinates

ROOT = 'docs/runway'
SRC = f'{ROOT}/_source'
S = 1024

# ---- backgrounds ----------------------------------------------------------------------------

def noise(seed, octaves=5):
    """Soft cloud noise, 0..1."""
    rng = np.random.default_rng(seed)
    total = np.zeros((S, S), dtype=np.float32)
    weight = 0
    for o in range(octaves):
        n = 4 * 2 ** o
        small = Image.fromarray((rng.random((n, n)) * 255).astype(np.uint8))
        total += np.asarray(small.resize((S, S), Image.BICUBIC), dtype=np.float32) / 255 * 0.5 ** o
        weight += 0.5 ** o
    return np.clip(total / weight, 0, 1)

def stars(img, seed, count=900, box=None):
    rng = random.Random(seed)
    d = ImageDraw.Draw(img)
    x0, y0, x1, y1 = box or (0, 0, S, S)
    for _ in range(count):
        x, y = rng.uniform(x0, x1), rng.uniform(y0, y1)
        b = int(rng.uniform(90, 255) ** 1.0)
        r = rng.choice([0.6, 0.6, 0.8, 0.8, 1.2, 1.8])
        tint = rng.choice([(b, b, b), (b, b, min(255, b + 30)), (min(255, b + 20), b, int(b * 0.85))])
        d.ellipse([x - r, y - r, x + r, y + r], fill=tint)
    return img

def nebula(seed, colours):
    """Clouds of gas in the given colours over black, with stars."""
    out = np.zeros((S, S, 3), dtype=np.float32)
    for i, colour in enumerate(colours):
        cloud = np.clip((noise(seed + i * 17) - 0.42) * 2.6, 0, 1) ** 1.6
        out += cloud[..., None] * np.array(colour, dtype=np.float32)
    dark = np.clip((noise(seed + 99) - 0.35) * 2.2, 0, 1)  # lanes of dust
    out *= (0.35 + 0.65 * dark)[..., None]
    img = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2))
    return stars(img, seed)

def night_sky_fireworks(seed):
    rng = random.Random(seed)
    img = Image.new('RGB', (S, S))
    d = ImageDraw.Draw(img)
    for y in range(S):
        t = y / S
        d.line([(0, y), (S, y)], fill=(int(6 + 18 * t), int(8 + 14 * t), int(26 + 30 * t)))
    stars(img, seed, 250)
    glow = Image.new('RGB', (S, S))
    g = ImageDraw.Draw(glow)
    bursts = [(210, 230, 190, (255, 80, 110)), (780, 200, 220, (255, 210, 90)), (520, 110, 150, (120, 190, 255)), (110, 560, 130, (220, 120, 255)), (910, 520, 140, (255, 150, 70))]
    for cx, cy, reach, colour in bursts:
        for i in range(46):
            a = i / 46 * math.tau + rng.uniform(-0.05, 0.05)
            far = reach * rng.uniform(0.75, 1.0)
            for k in range(14):  # a trail of sparks, drooping as it goes out
                f = k / 13
                x = cx + math.cos(a) * far * f
                y = cy + math.sin(a) * far * f + 26 * f * f
                r = 1.2 + 2.6 * f
                c = tuple(int(v * (0.35 + 0.65 * f)) for v in colour)
                for layer in (d, g):
                    layer.ellipse([x - r, y - r, x + r, y + r], fill=c)
        d.ellipse([cx - 9, cy - 9, cx + 9, cy + 9], fill=(255, 255, 240))
    glow = glow.filter(ImageFilter.GaussianBlur(14))
    return Image.fromarray(np.clip(np.asarray(img, dtype=np.float32) + np.asarray(glow, dtype=np.float32) * 0.9, 0, 255).astype(np.uint8))

def jump_tunnel(seed):
    """Streaks of light rushing out from a point: a jump in progress."""
    rng = random.Random(seed)
    img = Image.new('RGB', (S, S), (2, 4, 14))
    d = ImageDraw.Draw(img)
    cx, cy = S * 0.5, S * 0.42
    for _ in range(520):
        a = rng.uniform(0, math.tau)
        near, far = rng.uniform(30, 260), rng.uniform(320, 900)
        b = rng.uniform(0.4, 1)
        colour = rng.choice([(150, 200, 255), (220, 235, 255), (110, 150, 255), (200, 160, 255)])
        d.line([(cx + math.cos(a) * near, cy + math.sin(a) * near), (cx + math.cos(a) * far, cy + math.sin(a) * far)], fill=tuple(int(v * b) for v in colour), width=rng.choice([1, 1, 2, 3]))
    core = Image.new('RGB', (S, S))
    ImageDraw.Draw(core).ellipse([cx - 120, cy - 120, cx + 120, cy + 120], fill=(235, 245, 255))
    core = core.filter(ImageFilter.GaussianBlur(70))
    soft = img.filter(ImageFilter.GaussianBlur(5))
    out = np.asarray(img, dtype=np.float32) + np.asarray(soft, dtype=np.float32) * 0.8 + np.asarray(core, dtype=np.float32)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))

def orbit(seed):
    """Stars, with the curve of a planet and its thin blue air along the bottom."""
    img = stars(Image.new('RGB', (S, S), (1, 2, 8)), seed, 700)
    cx, cy, r = S * 0.5, S * 2.35, S * 1.62
    air = Image.new('RGB', (S, S))
    ImageDraw.Draw(air).ellipse([cx - r - 26, cy - r - 26, cx + r + 26, cy + r + 26], fill=(70, 150, 255))
    air = air.filter(ImageFilter.GaussianBlur(22))
    img = Image.fromarray(np.clip(np.asarray(img, dtype=np.float32) + np.asarray(air, dtype=np.float32), 0, 255).astype(np.uint8))
    land = (noise(seed + 5)[..., None] * np.array([40, 90, 60]) + np.array([18, 52, 120])).astype(np.float32)
    cloud = np.clip((noise(seed + 8) - 0.5) * 4, 0, 1)[..., None] * 200
    planet = Image.fromarray(np.clip(land + cloud, 0, 255).astype(np.uint8))
    mask = Image.new('L', (S, S), 0)
    ImageDraw.Draw(mask).ellipse([cx - r, cy - r, cx + r, cy + r], fill=255)
    img.paste(planet, (0, 0), mask.filter(ImageFilter.GaussianBlur(1.5)))
    return img

def spiral_galaxy(seed):
    rng = random.Random(seed)
    img = stars(Image.new('RGB', (S, S), (0, 0, 4)), seed, 600)
    layer = Image.new('RGB', (S, S))
    d = ImageDraw.Draw(layer)
    cx, cy = S * 0.5, S * 0.5
    for _ in range(9000):
        arm = rng.randrange(2)
        t = rng.uniform(0, 1) ** 0.7
        a = arm * math.pi + t * 5.2 + rng.gauss(0, 0.28)
        far = 30 + t * 400 + rng.gauss(0, 14)
        x = cx + math.cos(a) * far
        y = cy + math.sin(a) * far * 0.55  # seen at a slant
        b = rng.uniform(0.3, 1) * (1.1 - 0.6 * t)
        colour = (255, 225, 190) if t < 0.25 else rng.choice([(170, 200, 255), (255, 190, 220), (220, 230, 255)])
        r = rng.choice([0.7, 0.9, 1.3])
        d.ellipse([x - r, y - r, x + r, y + r], fill=tuple(int(v * b) for v in colour))
    haze = layer.filter(ImageFilter.GaussianBlur(16))
    core = Image.new('RGB', (S, S))
    ImageDraw.Draw(core).ellipse([cx - 60, cy - 34, cx + 60, cy + 34], fill=(255, 235, 200))
    core = core.filter(ImageFilter.GaussianBlur(34))
    out = sum(np.asarray(x, dtype=np.float32) * k for x, k in ((img, 1), (layer, 1), (haze, 1.6), (core, 1.2)))
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))

def clouds(seed, octaves=8, base=3, gain=0.55):
    """Cloud noise with fine detail, 0..1."""
    rng = np.random.default_rng(seed)
    total = np.zeros((S, S), dtype=np.float32)
    weight = 0
    for o in range(octaves):
        n = base * 2 ** o
        small = Image.fromarray(rng.random((n, n)).astype(np.float32))
        total += np.asarray(small.resize((S, S), Image.BICUBIC), dtype=np.float32) * gain ** o
        weight += gain ** o
    total /= weight
    lo, hi = np.percentile(total, [1, 99])
    return np.clip((total - lo) / (hi - lo), 0, 1)

def swirl(field, seed, amount):
    """The same clouds pulled about, so they curl into wisps rather than sitting as blobs."""
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    dx = (clouds(seed, 5, 2) - 0.5) * amount
    dy = (clouds(seed + 1, 5, 2) - 0.5) * amount
    return map_coordinates(field, [yy + dy, xx + dx], order=1, mode='reflect')

def bright_stars(light, seed, count, sizes, spikes=0.0):
    """Stars with a glow, and on the largest four thin rays; added to `light` (0..1 and over)."""
    rng = random.Random(seed)
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    tints = [(1, 1, 1), (0.75, 0.85, 1), (0.7, 0.8, 1), (1, 0.9, 0.75), (1, 0.75, 0.6), (0.85, 0.8, 1)]
    for _ in range(count):
        x, y, size = rng.uniform(0, S), rng.uniform(0, S), rng.uniform(*sizes)
        tint = np.array(rng.choice(tints), dtype=np.float32)
        reach = int(size * (60 if spikes else 14)) + 4
        x0, x1, y0, y1 = max(0, int(x) - reach), min(S, int(x) + reach), max(0, int(y) - reach), min(S, int(y) + reach)
        dx, dy = xx[y0:y1, x0:x1] - x, yy[y0:y1, x0:x1] - y
        d2 = dx * dx + dy * dy
        glow = 1.6 * np.exp(-d2 / (2 * (size * 0.8) ** 2)) + 0.35 * np.exp(-np.sqrt(d2) / (size * 3))
        if spikes:
            for a in (0.35, 0.35 + math.pi / 2):
                along = dx * math.cos(a) + dy * math.sin(a)
                off = -dx * math.sin(a) + dy * math.cos(a)
                glow += spikes * np.exp(-np.abs(along) / (size * 14)) * np.exp(-(off * off) / (2 * (0.45 + size * 0.12) ** 2))
        light[y0:y1, x0:x1] += glow[..., None] * tint
    return light

def nebula_galaxy(seed):
    """A spiral galaxy seen tilted, nearly side on, its arms winding out of a bright centre, in a
    field of coloured gas clouds, dark dust and stars."""
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    light = np.zeros((S, S, 3), dtype=np.float32)
    col = lambda *c: np.array(c, dtype=np.float32) / 255

    # -- the galaxy: where each point of the picture lies on its disc --
    gx, gy, reach, flat, lean = S * 0.37, S * 0.36, S * 0.60, 0.34, math.radians(-24)
    dx, dy = xx - gx, yy - gy
    u = dx * math.cos(lean) + dy * math.sin(lean)   # along the long axis
    v = -dx * math.sin(lean) + dy * math.cos(lean)  # across it (squeezed by the tilt)
    r = np.hypot(u, v / flat) / reach
    angle = np.arctan2(v / flat, u)
    wobble = swirl(clouds(seed + 40, 6, 3), seed + 41, 120)
    fine = swirl(clouds(seed + 42, 8, 6), seed + 43, 60)
    wind = angle - np.log(r + 0.035) * 2.6 + (wobble - 0.5) * 1.5
    arms = (0.5 + 0.5 * np.cos(2 * wind)) ** 3.4
    spurs = (0.5 + 0.5 * np.cos(4 * wind + 1.3)) ** 3 * 0.35
    edge = np.clip((1.08 - r) / 0.3, 0, 1) ** 1.5
    disc = np.exp(-r / 0.38) * edge
    arm_light = disc * (0.04 + 1.25 * arms + spurs) * (0.3 + 1.4 * fine)
    warm = np.clip(1 - r / 0.45, 0, 1)[..., None]
    galaxy = arm_light[..., None] * (col(255, 214, 160) * warm + col(130, 175, 255) * (1 - warm)) * 1.5
    # Pink clouds where stars are being born, strung along the arms.
    knots = np.clip(clouds(seed + 44, 7, 34) - 0.62, 0, 1) * 7
    galaxy += (knots * arms ** 2 * np.exp(-((r - 0.42) / 0.3) ** 2) * edge)[..., None] * col(255, 70, 140) * 0.95
    # Young blue clusters further out.
    blue = np.clip(clouds(seed + 45, 7, 44) - 0.66, 0, 1) * 6
    galaxy += (blue * arms * np.exp(-((r - 0.62) / 0.3) ** 2) * edge)[..., None] * col(120, 190, 255) * 0.6
    # Lanes of dust along the inside of each arm.
    lanes = (0.5 + 0.5 * np.cos(2 * wind + 1.0)) ** 4 * (0.3 + 1.2 * swirl(clouds(seed + 46, 8, 8), seed + 47, 50))
    through = np.exp(-3.6 * lanes * np.clip(1.05 - r, 0, 1) * np.clip(r / 0.08, 0, 1))
    # The centre: a swollen ball of old yellow stars, standing a little proud of the disc.
    rb = np.hypot(u, v / 0.62) / reach
    bulge = np.exp(-(rb / 0.034) ** 0.75)[..., None] * col(255, 218, 165) * 1.9 + np.exp(-(rb / 0.012) ** 1.2)[..., None] * col(255, 250, 235) * 3
    galaxy = galaxy * through[..., None] + bulge * (0.5 + 0.5 * through[..., None])
    # Single stars picked out along the arms.
    specks = (rng.random((S, S)) < np.clip(arm_light * 0.24, 0, 0.35)) * rng.random((S, S)) ** 2
    galaxy += gaussian_filter(specks.astype(np.float32), 0.6)[..., None] * col(225, 235, 255) * 2.6
    halo = gaussian_filter(galaxy, (22, 22, 0)) * 0.4 + gaussian_filter(galaxy, (90, 90, 0)) * 0.3

    # -- the gas clouds around it --
    away = np.clip(r / 0.95, 0, 1) ** 1.5  # thin over the galaxy, so it is seen through a gap in them
    def gas(i, colour, cut, power, where, strength, pull=170):
        cloud = swirl(clouds(seed + i, 8, 3), seed + i + 100, pull)
        wisps = 1 - np.abs(2 * swirl(clouds(seed + i + 200, 8, 5), seed + i + 300, pull) - 1)  # bright threads
        amount = np.clip((cloud - cut) / (1 - cut), 0, 1) ** power * (0.3 + 1.15 * wisps ** 3)
        return (amount * where * strength)[..., None] * col(*colour)
    sx, sy = xx / S, yy / S
    lower_right = np.clip(0.15 + 1.1 * (0.55 * sx + 0.75 * sy - 0.45), 0, 1.3)
    upper_right = np.clip(1.5 * (sx - sy * 0.7 - 0.12), 0, 1.2)
    lower_left = np.clip(1.5 * (sy - sx * 0.8 - 0.1), 0, 1.2)
    nebula = gas(1, (255, 45, 140), 0.36, 1.5, lower_right * away, 1.25)          # magenta
    nebula += gas(2, (120, 60, 255), 0.34, 1.4, (0.35 + lower_right) * away, 0.95)  # violet
    nebula += gas(3, (20, 190, 230), 0.42, 1.6, (upper_right + 0.25) * away, 1.1)   # teal
    nebula += gas(4, (40, 90, 255), 0.36, 1.4, (lower_left + 0.3) * away, 0.9)      # blue
    nebula += gas(5, (255, 170, 70), 0.60, 1.8, lower_right * away, 1.7, 120)      # gold, where it is thickest
    nebula += gas(6, (255, 90, 200), 0.50, 1.7, lower_left * away, 0.9)             # rose
    # Dark dust in front of the gas: pillars and torn edges.
    dust = swirl(clouds(seed + 60, 8, 4), seed + 61, 200)
    nebula *= (0.12 + 0.88 * np.clip((dust - 0.30) / 0.35, 0, 1) ** 1.3)[..., None]
    nebula += gaussian_filter(nebula, (30, 30, 0)) * 0.55  # the glow of the gas on itself

    # -- stars --
    far = (rng.random((S, S)) < 0.0035) * rng.random((S, S)) ** 4
    tint = 0.75 + 0.25 * rng.random((S, S, 3))
    light += gaussian_filter(far.astype(np.float32), 0.55)[..., None] * tint * 5
    light += np.array([0.004, 0.006, 0.02], dtype=np.float32)  # space is not quite black
    light += nebula + galaxy + halo
    bright_stars(light, seed + 70, 110, (0.7, 1.5))
    bright_stars(light, seed + 71, 9, (1.6, 2.6), spikes=1.1)

    # -- as a camera would take it: bright parts roll off to white, colours kept rich, corners a touch darker --
    light *= (1 - 0.3 * np.clip(np.hypot(sx - 0.5, sy - 0.5) / 0.75, 0, 1) ** 2.2)[..., None]
    out = 1 - np.exp(-light * 1.45)
    grey = out.mean(axis=2, keepdims=True)
    out = np.clip(grey + (out - grey) * 1.25, 0, 1) ** 0.92
    return Image.fromarray((out * 255).astype(np.uint8))

# ---- putting him in -------------------------------------------------------------------------

def picture(path):
    """A ready-made background from the runway folder, at the size of the frames."""
    return Image.open(f'{ROOT}/{path}').convert('RGB').resize((S, S), Image.LANCZOS)

def figure(name):
    """A cut-out, trimmed to what is in it."""
    im = Image.open(f'{SRC}/{name}.png').convert('RGBA')
    return im.crop(im.getbbox())

def place(bg, cut, height, at, turn=0, light=None, strength=0.35, rim=None):
    """Him over a background: `height` as a share of the picture's, centred at `at` (shares), turned `turn` degrees, tinted by the background's light.
    `rim` = (x, y, colour): a bright light at that point of the picture (shares) catches the edges of him that face it."""
    scale = height * S / cut.size[1]
    cut = cut.resize((max(1, round(cut.size[0] * scale)), max(1, round(cut.size[1] * scale))), Image.LANCZOS)
    if light:
        rgb = np.asarray(cut.convert('RGB'), dtype=np.float32)
        rgb = rgb * (1 - strength) + rgb * (np.array(light, dtype=np.float32) / 255) * strength * 1.6
        tinted = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).convert('RGBA')
        tinted.putalpha(cut.getchannel('A'))
        cut = tinted
    if turn:
        cut = cut.rotate(turn, expand=True, resample=Image.BICUBIC)
    if rim:
        to = np.array([rim[0] - at[0], rim[1] - at[1]], dtype=np.float32)
        to /= np.hypot(*to) or 1
        solid = np.asarray(cut.getchannel('A'), dtype=np.float32) / 255
        rows, cols = np.mgrid[0:solid.shape[0], 0:solid.shape[1]].astype(np.float32)
        edge = np.zeros_like(solid)
        for reach, share in ((3, 0.5), (7, 0.3), (14, 0.2)):  # a thin bright edge, fading into him
            toward = map_coordinates(solid, [rows + to[1] * reach, cols + to[0] * reach], order=1, mode='constant')
            edge += share * solid * (1 - toward)
        edge = gaussian_filter(edge, 1.2)[..., None]
        rgb = np.asarray(cut.convert('RGB'), dtype=np.float32)
        rgb = rgb * (0.78 + 0.22 * edge) + edge * np.array(rim[2], dtype=np.float32) * 0.9  # and the rest of him a little darker
        lit = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).convert('RGBA')
        lit.putalpha(cut.getchannel('A'))
        cut = lit
    out = bg.convert('RGBA')
    out.alpha_composite(cut, (round(at[0] * S - cut.size[0] / 2), round(at[1] * S - cut.size[1] / 2)))
    return out.convert('RGB')

def seated(bg, lead, light=None, strength=0.3):
    """Him in his seat, exactly where the stream view has him, over a background."""
    cut = Image.open(f'{SRC}/seat-{lead}.png').convert('RGBA')
    if light:
        rgb = np.asarray(cut.convert('RGB'), dtype=np.float32)
        rgb = rgb * (1 - strength) + rgb * (np.array(light, dtype=np.float32) / 255) * strength * 1.6
        tinted = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).convert('RGBA')
        tinted.putalpha(cut.getchannel('A'))
        cut = tinted
    out = bg.convert('RGBA')
    out.alpha_composite(cut)
    return out.convert('RGB')

def roses(img, seed):
    """Roses heaped along the bottom of the picture and climbing its sides (TikTok's own rose picture)."""
    rng = random.Random(seed)
    rose = Image.open('docs/gift_icons/rose.webp').convert('RGBA')
    out = img.convert('RGBA')
    spots = [(rng.uniform(0, S), S - rng.uniform(0, 210) * rng.uniform(0.3, 1)) for _ in range(70)]
    spots += [(side + rng.uniform(-70, 70), rng.uniform(S * 0.35, S)) for side in (40, S - 40) for _ in range(16)]
    spots.sort(key=lambda p: p[1])
    for x, y in spots:
        size = int(rng.uniform(110, 190))
        one = rose.resize((size, size), Image.LANCZOS).rotate(rng.uniform(-40, 40), expand=True, resample=Image.BICUBIC)
        out.alpha_composite(one, (int(x - one.size[0] / 2), int(y - one.size[1] / 2)))
    return out.convert('RGB')

END = {
    # The background is a picture made in Runway, kept beside the frames it is used for.
    'galaxy': lambda: place(picture('galaxy/Frozen Drift Through the Galaxy.png'), figure('figure-float'), 0.44, (0.62, 0.62), turn=34, light=(170, 175, 255), strength=0.25, rim=(0.37, 0.27, (255, 226, 190))),
    'fireworks': lambda: seated(night_sky_fireworks(3), 'drift', light=(255, 190, 150), strength=0.2),
    'interstellar': lambda: seated(jump_tunnel(5), 'brace', light=(170, 200, 255), strength=0.4),
    'rosa-nebula': lambda: roses(seated(nebula(23, [(255, 70, 130), (255, 130, 170), (150, 50, 160)]), 'drift', light=(255, 160, 190), strength=0.3), 4),
    'universe': lambda: place(spiral_galaxy(2), figure('figure-drift'), 0.045, (0.5, 0.5), turn=-15),
}

# ---- the scenes -----------------------------------------------------------------------------

STYLE = "Square picture, one continuous shot, cinematic sci-fi lighting. The alien keeps the same face, skin and floral shirt throughout."
SCENES = [
 dict(slug='galaxy', gift='Galaxy', coins='1,000', lead='recoil',
      then="He is hurled out of his seat into outer space in streaks of coloured light, like a ship jumping to hyperdrive, then stops dead and hangs frozen beside a great spiral galaxy that slowly spins.",
      end="Vanduude hanging frozen in open space, turned on his side, arms flung out toward a great spiral galaxy seen tilted, nearly side on, legs hanging loose and relaxed, with purple, blue and magenta nebula clouds all around and small ice crystals drifting near him.",
      prompt="The alien in the floral shirt, already yanked back with his arms flung up, is ripped out of his chair and hurled into outer space at impossible speed. The black background bursts into long streaks of coloured light, magenta, violet, blue and gold, rushing past him on every side like a spaceship jumping to hyperdrive. Then the streaks snap to a dead stop and he hangs frozen in open space, weightless and perfectly still, legs hanging loose and relaxed, arms reaching out toward a vast spiral galaxy seen tilted, nearly side on. The galaxy rotates slowly and steadily, spinning in its own plane around its bright golden centre, its arms sweeping round. Glowing purple, blue and magenta nebula clouds surround him and small ice crystals drift past, glinting.",
      name="The letters of the name are torn loose one at a time and fly out after him. In the last picture they float beside him in the nebula, spelling the name."),
 dict(slug='fireworks', gift='Fireworks', coins='1,088', lead='recoil',
      then="A firework goes off right in front of him; the room opens to a night sky and a full display bursts all around while he gives in and watches.",
      end="Vanduude in his seat looking up, arms half raised, with a night sky full of bursting fireworks behind him.",
      prompt="The alien in the floral shirt recoils as a firework shoots up past his face and bursts. The black background gives way to a deep blue night sky. More fireworks climb and burst all around him in red, gold, blue and violet, lighting his face in their colours. He lowers his arms slowly, tilts his head back and watches the display, sparks drifting down around him.",
      name="One firework bursts into the letters of the name, which hang in the sky above his head and fade as sparks."),
 dict(slug='whale-diving', gift='Whale Diving', coins='2,150', lead='drift',
      then="The room floods to deep blue and he floats up out of his seat as an enormous space whale glides past behind him.",
      end="Vanduude floating, arms out, very still, with a whale many times his size passing close behind him in deep blue.",
      end_art="An enormous space whale, many times the size of the alien, gliding past close behind him in deep blue water-like space, shafts of pale light from above, small glowing particles drifting. The alien floats in front of it, arms out, very still, looking back over his shoulder at it. Square picture.",
      prompt="The alien in the floral shirt, arms drifting up, floats slowly out of his chair as the black background floods to deep ocean blue, with shafts of pale light from above. An enormous space whale, many times his size, glides slowly into view behind him and passes close, its eye level with him. He keeps very still, turning only his head to watch it.",
      name="The whale tows the name behind it on a line, like a banner behind a plane, as it passes."),
 dict(slug='motorcycle', gift='Motorcycle', coins='2,988', lead='walkoff',
      then="The background fades to black as he stands up, turns his back and steps away, reaching out with his left hand. It cuts quickly to him already riding a Harley Davidson away from the camera, two women in red bikinis behind him, before he grabs the front brake and lets the rear wheel break loose, skidding the bike right round in a smoking burnout to face the camera, flames coming off the rear wheel and exhaust pipes.",
      end="Vanduude on the Harley with the two riders behind him, mid-burnout, front wheel braked still, rear wheel spinning loose in smoke, flames off the rear wheel and pipes, the bike swung round to face the camera.",
      end_art="The alien in the floral shirt riding a Harley Davidson, grinning an evil grin, two women in red bikinis riding behind him; the bike faces the camera, front wheel braked and planted, rear wheel spun sideways and smoking, caught mid-skid in a burnout, flames coming off the rear wheel and exhaust pipes. Square picture, wide-angle lens.",
      prompt="The alien in the floral shirt, standing with his back to camera, takes a few steps and reaches out with his left hand. The scene cuts quickly to him already riding a Harley Davidson away from the camera, two female riders in red bikinis seated behind him. He grabs the front brake, locking the front wheel, while the rear wheel breaks traction and swings the bike round in a smoking skid until it faces the camera square on, flames coming off the rear wheel and exhaust pipes.",
      name="The name is painted on the road in huge letters; the burnout's smoke drifts across it as the bike spins to face it."),
 dict(slug='airplane', gift='Airplane', coins='6,000', lead='brace',
      then="He is in a cockpit at full thrust and a fighter escort forms up on both sides; he salutes.",
      end="Vanduude in a cockpit seat saluting, a fighter ship close on each side through the canopy.",
      end_art="The alien in the floral shirt seated in a spaceship cockpit, giving a slow salute, seen from the front through the canopy; a sleek fighter ship flying in close formation on each side, stars and a planet behind. Square picture, wide-angle lens.",
      prompt="The alien in the floral shirt, braced back in his seat, opens his eyes as the black background becomes the inside of a spaceship cockpit, stars rushing past the canopy. Two sleek fighter ships slide into formation, one on each side, close enough to see their pilots. He relaxes, raises one hand and gives a slow salute; the fighters waggle their wings.",
      name="The two fighters skywrite the name across the stars ahead of him."),
 dict(slug='sports-car', gift='Sports Car', coins='7,000', lead='recoil',
      then="A hangar opens up around him and a gleaming new ship lowers on a lift behind him; he turns and admires it.",
      end="Vanduude turned in his seat, looking up at a gleaming new ship on a lift behind him, its lights on.",
      end_art="A spaceship hangar. A gleaming new red sports ship, lights on, standing on a raised lift. In front of it the alien in the floral shirt, seated, turned to look up at it over his shoulder, arms spread in delight. Square picture, wide-angle lens.",
      prompt="The alien in the floral shirt throws his arms up in surprise as the black background opens into a huge spaceship hangar. Behind him a gleaming new red sports ship is lowered on a lift, its lights coming on one by one. He turns in his seat to look up at it, arms spread, and nods slowly in approval.",
      name="The name is on the ship: painted along its side like a registration, revealed as the lift comes down."),
 dict(slug='interstellar', gift='Interstellar', coins='10,000', lead='brace',
      then="A jump point opens behind him and pulls everything through: he is pinned in his seat in a tunnel of stretched light.",
      end="Vanduude braced in his seat, eyes shut, in the middle of a tunnel of blue-white light streaks.",
      prompt="The alien in the floral shirt, braced with gritted teeth and eyes shut, is pinned into his chair as a jump point opens behind him. The black background collapses to a single bright point that explodes outward into a tunnel of blue-white light streaks rushing past on every side. The chair shakes, the skin of his face stretches back, and the streaks grow longer and brighter around him.",
      name="The letters of the name are stretched into the streaks of light as they pass him, then snap back for a moment."),
 dict(slug='rosa-nebula', gift='Rosa Nebula', coins='15,000', lead='drift',
      then="The walls fall away to a rose-pink nebula and roses bloom up around his chair; this once he does not smash them.",
      end="Vanduude in his seat, arms out, puzzled, heaped round with roses under a pink nebula.",
      prompt="The alien in the floral shirt looks around, puzzled, arms drifting up, as the black background dissolves into a vast rose-pink nebula full of stars. Red roses grow up from below, wind around his chair and bloom all around him until he is heaped round with them. He raises a fist to smash them away, stops, and slowly lowers it.",
      name="A row of buds opens across the nebula, each bloom a letter of the name."),
 dict(slug='rocket', gift='Rocket', coins='20,000', lead='brace',
      then="Launch: he is crushed into his seat as the sky goes from blue to black, and he rockets on through space in an old flame-and-skull-painted ship, seen grinning through its porthole as it blazes past the curve of the planet.",
      end="Vanduude grinning through the porthole of a flame-and-skull-painted rocket, numbered 13, engine blazing, racing past the curve of a blue planet with a moon and a distant galaxy beyond.",
      end_art="The alien in the floral shirt seen through the round porthole of an old rocket ship, painted with flames and a skull and numbered 13, grinning; its engine blazes a long trail of fire as it races past the curve of a blue planet, with a moon and a distant spiral galaxy beyond. Square picture, wide-angle lens.",
      prompt="The alien in the floral shirt, braced with gritted teeth, is crushed down into his chair as a rocket launches under him. The black background becomes sky that darkens from blue to black as the picture shakes violently. As the shaking settles into the steady roar of the engine, the camera rushes backward straight through the round glass porthole behind him, the glass and ship's hull passing by overhead, out into open space: now outside, it keeps pulling back to reveal the whole rocket, an old ship painted with flames and a skull and numbered 13, the alien still grinning through the little porthole, its engine blazing a long trail of fire as it races on past the curve of a blue planet, a moon and a distant spiral galaxy beyond.",
      name="The name replaces the '13' painted on the rocket's nose as it races past."),
 dict(slug='lion', gift='Lion', coins='29,999', lead='recoil',
      then="The black background falls away to a sunny beach as a huge lion appears beneath him, already saddled and harnessed; he swings onto its back and it rears up roaring, then strides out through the surf as startled sunbathers scatter.",
      end="Vanduude riding a huge roaring lion through the surf on a beach, startled sunbathers and a barking dog scattering round them.",
      end_art="A sunny beach. The alien in the floral shirt rides a huge lion, saddled and harnessed, wading through the surf; the lion's head is thrown back, roaring, teeth bared. Startled sunbathers scatter and stare around them, one woman's little dog barking and straining at its leash. Square picture, wide-angle lens.",
      prompt="The alien in the floral shirt, arms flung up, watches as the black background falls away into a bright sunny beach. A huge lion appears beneath him, already fitted with a saddle and harness; he swings up onto its back, grips the harness, and it rears its head back and roars. It strides forward through the surf, water splashing round its paws, as sunbathers on the beach scatter and stare, a woman's little dog barking and straining at its leash.",
      name="The name is drawn in the wet sand ahead of the lion's paws, and washes away under the surf as it strides through."),
 dict(slug='universe', gift='Universe', coins='44,999', lead='drift',
      then="The camera pulls back out of the room, the ship and the system until he is a speck in front of a whole galaxy.",
      end="A spiral galaxy filling the picture, with Vanduude a tiny figure at its centre.",
      prompt="The alien in the floral shirt looks around, arms drifting up, as the camera pulls straight back from him, faster and faster. The black background becomes space. He and his chair shrink to a speck; planets, then a sun, then whole star systems rush past the camera, until a vast spiral galaxy fills the picture with him a single tiny figure at its centre.",
      name="Stars come out one by one across the galaxy and join up into the name, as a constellation."),
]

README = """# Runway video scenes (1,000 coins and up)

One folder per gift. In each:

| File | What it is |
|---|---|
| `start.png` | **Start frame.** The last picture of the gift's 3D lead-in: the live Vanduude, in the pose the lead-in leaves him in, on black. The clip begins here, so the cut from live to clip is not seen. |
| `end.png` | **End frame.** The last picture of the clip. Where it is missing, `prompt.md` has the words to make it in Runway. |
| `prompt.md` | What to give Runway, and how the sender's name comes into the scene. |

`ref-character-front.png` (here, shared by every scene) is the reference image. `ref-character-sheet.png` is a spare with several views.

Settings: square (1:1), 10 seconds.

## How the pictures are made

- `_source/` holds pictures captured from the app:
  - `start-<lead>.png`: the stream view held in a lead-in's pose (`?stream&demo&character=vanduude&pose=0,0,0,0&body=off&scene=recoil`, or `brace`, `drift`), 1024 x 1024.
  - `seat-<lead>.png`: the same with `&key=alpha`, so the background is see-through.
  - `figure-<lead>.png`: the whole figure without the seat (`?demo&character=vanduude&pose=0,0,0,0&body=off&scene=recoil&plain&look=0,1.15,0,5.4,25`), see-through background.
- `python docs/runway/build.py` (run from the project folder) copies the start frames, draws the end-frame backgrounds, puts him into them, and writes every `prompt.md`. Change a scene's words in `build.py`, not in `prompt.md`, or the next build overwrites them.

The three lead-ins and which gift uses which are in `app/src/scenes.ts`.
"""

def main():
    os.makedirs(ROOT, exist_ok=True)
    io = open
    io(f'{ROOT}/README.md', 'w', encoding='utf-8', newline='\n').write(README)
    for sc in SCENES:
        out = f"{ROOT}/{sc['slug']}"
        os.makedirs(out, exist_ok=True)
        # On black, not green: Runway has no use for the green, and it leaves a green edge round him.
        seated(Image.new('RGB', (S, S), (0, 0, 0)), sc['lead']).save(f'{out}/start.png')
        made = sc['slug'] in END
        if made:
            END[sc['slug']]().save(f'{out}/end.png')
        lines = [
            f"# {sc['gift']} ({sc['coins']} coins)", '',
            f"**Scene:** {sc['then']}", '',
            '## What to give Runway', '',
            '| What | File |', '|---|---|',
            f"| Start frame | `start.png` (the end of the \"{sc['lead']}\" lead-in, on black) |",
            f"| End frame | {'`end.png`' if made else 'Not made yet: see below'} |",
            '| Reference image | `../ref-character-front.png` |', '',
            'Settings: square (1:1), 10 seconds.', '',
            '## Prompt', '',
            f"> {sc['prompt']} {STYLE}", '',
            '## End frame', '',
            sc['end'], '',
        ]
        if made:
            lines += ['`end.png` is put together from the 3D Vanduude and a drawn background. If Runway makes a better one from the words above and the reference image, use that instead.', '']
        else:
            lines += ['I cannot make this one: it needs something I have no picture of. Make it in Runway from the reference image and these words, and save it here as `end.png`:', '', f"> {sc['end_art']}", '']
        lines += ['## The sender\'s name', '', f"Added by the app, never part of the clip. {sc['name']}", '']
        io(f'{out}/prompt.md', 'w', encoding='utf-8', newline='\n').write('\n'.join(lines))
        print(sc['slug'], 'start', 'end' if made else '(no end frame)')

main()
