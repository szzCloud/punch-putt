"""Turns the pictures painted with the cartoon LoRA (art/) into game textures (src/tex/).

Ground and wall pictures are divided by their own main colour, which leaves white with
the painted lines and shading, so each map can still tint them its own colours."""
from PIL import Image
import numpy as np

SIZE = 512


def load(name):
    return np.asarray(Image.open(f'art/{name}.webp').convert('RGB')).astype(np.float32)


def save(name, a, size=SIZE, quality=82):
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    if size:
        im = im.resize(size if isinstance(size, tuple) else (size, size), Image.LANCZOS)
    im.save(f'src/tex/{name}.webp', quality=quality, method=6)


def whiten(a, pct=60, contrast=1.0, grey=False):
    if grey:
        a = np.repeat((a @ [0.3, 0.59, 0.11])[..., None], 3, 2)
    base = np.percentile(a.reshape(-1, 3), pct, axis=0)
    r = a / base
    return 255 * np.clip(1 + (r - 1) * contrast, 0, 1)


for src, dst, pct, contrast in [
    ('grass', 'grass', 50, 1.0), ('brick', 'brick', 50, 1.0), ('wood', 'wood', 50, 1.0),
    ('sand', 'sand', 50, 1.15), ('road', 'road', 50, 1.6), ('leaves', 'leaf', 70, 1.0),
    ('bark', 'bark', 75, 1.3), ('stone', 'stone', 70, 0.9), ('planet', 'moon', 50, 1.0),
]:
    a = load(src)
    if src == 'wood':
        a = np.rot90(a)  # planks run upwards, like the drawn ones
    out = whiten(a, pct, contrast, src in ('leaves', 'brick', 'bark'))
    if src == 'grass':  # the painted grass has only four tufts, so copy them around
        rng = np.random.default_rng(7)
        for i in range(26):
            y, x = [(18, 366), (190, 32), (332, 436), (412, 38)][i % 4]
            tuft = np.repeat(out[y:y + 26, x:x + 48].mean(axis=2, keepdims=True), 3, 2)
            tuft = tuft[:, ::-1] if i % 3 else tuft
            v, u = rng.integers(0, 512 - 26), rng.integers(0, 512 - 48)
            out[v:v + 26, u:u + 48] *= tuft / 255
    save(dst, out)

# Water and slime have highlights lighter than the base, so white is kept for those.
for src, dst, k in [('water', 'water', 1.5), ('lava', 'slime', 2.2)]:
    a = load(src)
    base = np.median(a.reshape(-1, 3), axis=0)
    lum = (a @ [0.3, 0.59, 0.11]) / (base @ [0.3, 0.59, 0.11])
    save(dst, np.repeat((205 * (1 + (lum - 1) * k))[..., None], 3, 2))

# Building fronts, cut out of their pictures. Walls go white so each building gets its own colour.
def wall(a, y, x, glass):
    out = 255 * np.clip(a / a[y, x], 0, 1)
    out[glass(a)] = (140, 190, 240)
    return out


h = load('house')
save('house', wall(h[183:505, 24:506], 40, 220, lambda a: a.min(axis=2) > 238), (512, 342))
s = load('shop')
save('shop', s[0:434, 40:458], (512, 532))
f = load('flats')
f = wall(f[186:490, 353:487], 100, 60, lambda a: (a[..., 1] > a[..., 0] + 5) & (a[..., 0] > 140))
save('flats', np.hstack([f, f]))

# Shirts: lift the painted cloth to the bright colour of each outfit.
for i, (rgb, box) in enumerate([
    ((255, 214, 30), (0, 0, 256, 256)), ((0, 190, 225), (0, 0, 400, 400)), ((255, 84, 158), (130, 120, 420, 410)),
    ((84, 218, 96), (110, 100, 420, 410)), ((160, 96, 246), (60, 30, 320, 290)), ((255, 66, 58), (0, 0, 342, 342)),
]):
    a = load(f'fabric{i + 1}')
    x0, y0, x1, y1 = box
    base = a[60, 60] if i == 0 else a[100, 60] if i == 1 else a[10, 10] if i == 5 else np.median(a.reshape(-1, 3), axis=0)
    k = np.array(rgb) / np.maximum(base, 1)
    light = np.clip((a.min(axis=2, keepdims=True) - 150) / 60, 0, 1)  # keep whites and creams as they are
    save(f'fabric{i + 1}', a[y0:y1, x0:x1] * np.where(light > 0, 1 + (k - 1) * (1 - light), k)[y0:y1, x0:x1], 256)
d = load('denim')
save('denim', whiten(d[:, 60:400], 60), 256)

# Clouds, cut out of the sky.
for i, (src, box) in enumerate([('sky', (100, 40, 204, 82)), ('flats', (16, 26, 198, 82))]):
    x0, y0, x1, y1 = box
    a = load(src)[y0:y1, x0:x1]
    sky = a[2, 2]
    alpha = np.clip((np.abs(a - sky).max(axis=2) - 14) / 30, 0, 1)
    out = np.dstack([np.clip(a, 0, 255), alpha * 255]).astype(np.uint8)
    im = Image.fromarray(out, 'RGBA')
    im.resize((im.width * 2, im.height * 2), Image.LANCZOS).save(f'src/tex/cloud{i + 1}.webp', quality=85, method=6)

# Mumbai streets.
def tone(a, mask, base):
    """Whitens only the masked paint, so the wood, doors and washing keep their own colours."""
    m = mask[..., None]
    return np.where(m, 255 * np.clip(a / np.array(base), 0, 1), a)


save('basalt', whiten(load('basalt'), 60, 1.2))
save('tin', whiten(load('tin'), 85, 0.9, True))
save('sheet', whiten(load('sheet')[62:462, 52:478], 60, 1.4), 256)
p = load('paving')
red = p[..., 0] > p[..., 1] * 1.25
p = whiten(p, 90, 0.8, True)
p[red] *= np.array([1.0, 0.84, 0.78])
save('paving', np.clip(p * 1.12, 0, 255))
g = load('gothic')[12:, :]
glass = (np.abs(g[..., 0] - g[..., 2]) < 26) & (g.max(axis=2) > 70) & (g.max(axis=2) < 190)
white = g.min(axis=2) > 190
out = whiten(g, 70, 0.9, True)
stripe = (g[..., 0] > 130) & (g[..., 1] < 60)
out[glass] = g[glass] * np.array([0.62, 0.8, 1.15])
out[stripe] = (214, 70, 62)
save('gothic', out)
c = load('chawl')[52:, :]
r_, g_, b_ = c[..., 0], c[..., 1], c[..., 2]
teal = (g_ > r_ + 45) & (b_ > r_ + 35) & (g_ > 110) & (g_ >= b_ - 4)
yellow = (r_ > 185) & (g_ > 150) & (b_ < 130)
c = tone(c, teal, np.median(c[teal], axis=0))
save('chawl', tone(c, yellow, np.median(c[yellow], axis=0)))
