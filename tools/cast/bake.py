"""Bakes the cast into src/render/people. Run: CAST_ASSETS=<ara3d-data>/assets python3 bake.py [name…]"""
import gzip, json, pathlib, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageChops, ImageEnhance, ImageFilter
import body, cast, mask
from mhio import A

OUT = pathlib.Path(__file__).resolve().parents[2] / 'src/render/people'; FLOOR = .62

def picture(file): return A + ('web/textures/' if pathlib.Path(A + 'web/textures/' + file).exists() else 'textures/') + file
# The stock shirts carry a logo. These boxes (left, top, right, bottom as fractions) are filled with plain cloth.
PLAIN = {'female_casualsuit02': [(.7, .14, .89, .32)], 'male_casualsuit04': [(.49, .095, .63, .235)], 'male_casualsuit02': [(.49, .095, .63, .235)], 'male_casualsuit06': [(.18, .04, .4, .22), (.42, .04, .72, .24)]}
def paint(job):
    """Flattens photographic texture into brushed colour, then dyes it."""
    name, file, tint, size, look = job; im = Image.open(picture(file)); im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P') else 'RGB'); alpha = im.getchannel('A') if im.mode == 'RGBA' else None; rgb = im.convert('RGB')
    for part, boxes in PLAIN.items():
        for b in boxes if part in file else []: x0, y0, x1, y1 = (int(k * rgb.width) for k in b); rgb.paste(rgb.getpixel((x0 - 4, (y0 + y1) // 2)), (x0, y0, x1, y1))
    if look == 'skin': rgb = rgb.resize((1024, 1024), Image.LANCZOS).filter(ImageFilter.MedianFilter(9)).filter(ImageFilter.GaussianBlur(5)); rgb = ImageEnhance.Color(rgb).enhance(1.22); rgb = ImageEnhance.Brightness(rgb).enhance(1.1)
    if look == 'cloth': rgb = rgb.filter(ImageFilter.MedianFilter(5)); rgb = ImageEnhance.Color(rgb).enhance(1.25)
    if look == 'hair': rgb = rgb.filter(ImageFilter.GaussianBlur(1.6))
    if tint != '#ffffff': rgb = ImageChops.multiply(rgb, Image.new('RGB', rgb.size, tuple(int(tint[i:i + 2], 16) for i in (1, 3, 5))))
    if look in ('cloth', 'hair') and tint != '#ffffff': rgb = ImageEnhance.Brightness(rgb).enhance(1.35)
    if alpha is not None: rgb.putalpha(alpha.resize(rgb.size))
    if rgb.width > size: rgb = rgb.resize((size, rgb.height * size // rgb.width), Image.LANCZOS)
    rgb.save(OUT / name, quality=80, method=4)

def normals(p):
    v, t = p['v'], p['tri']; n = np.zeros_like(v); f = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    for k in range(3): np.add.at(n, t[:, k], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)

def person(id):
    c = cast.CAST[id]; base = body.shape(c); v = body.stylize(base, c); M = body.pose(v, c['arms']); parts, hide = [], []
    def add(kind, file, tex, **k): p = body.fit(file, v, M); hide.extend(p['hide']); parts.append((p, kind, tex, k))
    w = body.item('outfits', c['wear']); m, tint = w['material'], c['cloth']; add('cloth', w['file'], (m['dye'] if tint != '#ffffff' and 'dye' in m else m['diffuse'], tint, 1024, 'cloth'), two=m['doubleSided'], mask=m['alpha'] == 'mask')
    h = body.item('hair', c['hair']); add('hair', h['file'], (h['material'].get('dye', h['material']['diffuse']), c['dye'], 768, 'hair'), mask=h['material']['alpha'] == 'mask')
    if 'hat' in c: h = body.item('hats', c['hat']); add('cloth', h['file'], (h['material']['diffuse'], '#c89a60', 512, 'cloth'), two=True, mask=False)
    sk = body.skin(v, M, hide); hands = body.W[:, [i for b, i in body.BONES.items() if b.startswith(('wrist', 'metacarpal', 'finger'))]].sum(1); sk['v'] = sk['v'] - normals(sk) * (.13 * np.clip(1 - 2.6 * body.HEADW - hands, 0, 1))[:, None]; parts.append((sk, 'skin', None, {})); face, spots = mask.mask(v, cast.LOOK[id]); parts.append((face, 'face', None, {}))
    ground = min(p['v'][:, 1].min() for p, *_ in parts); posed = body.put(M, v); place = lambda a: ((np.array(a, float) - [0, ground, 0][:np.shape(a)[-1]]) * .1).round(4).tolist(); face = dict(lo=place(spots['lo']), hi=place(spots['hi']), eye=place(spots['eye']), rim=place(spots['rim']), lips=place(spots['lips']), under=place(spots['under']), r=(spots['r'] * .1).round(4).tolist(), gap=round(spots['gap'] * .1, 4), ey=round((spots['ey'] - ground) * .1, 4), drop=round(spots['drop'] * .1, 4))
    return id, [pack(p, k, t, ground, x) for p, k, t, x in parts], dict(neck=place(body.joint(v, 'neck02____head')), look=cast.LOOK[id], face=face, glasses=c.get('glasses'), top=float((posed[body.B['regions'] == 0][:, 1].max() - ground) * .1))

def squeeze(a):
    """16-bit columns as running differences, high bytes first: the same numbers, half the download."""
    d = np.diff(np.round(a).astype(np.int64), axis=0, prepend=0).astype('<u2').T.reshape(-1); return np.concatenate([(d >> 8).astype('u1'), (d & 255).astype('u1')])

def pack(p, kind, tex, ground, extra):
    v, t, u = (p['v'] - [0, ground, 0]) * .1, p['tri'], p['uvt']; keep = v[t][:, :, 1].max(1) > FLOOR; t, u = t[keep], u[keep]
    pair, inv = np.unique(np.stack([t.ravel(), u.ravel()], 1), axis=0, return_inverse=True); vi, ui = pair[:, 0], pair[:, 1]; pos, uv = v[vi], p['uv'][ui]; lo, span = pos.min(0), np.ptp(pos, axis=0); assert len(pos) < 65536
    ulo, uspan = uv.min(0), np.maximum(np.ptp(uv, axis=0), 1e-6); arrays = dict(pos=squeeze((pos - lo) / span * 65535), nor=np.round((p['nor'] if 'nor' in p else normals(p))[vi] * 127).astype('i1'), uv=squeeze((uv - ulo) / uspan * 65535), head=np.round(p['head'][vi] * 255).astype('u1'), idx=squeeze(inv.reshape(-1, 3))); meta = dict(kind=kind, tex=tex, n=len(pos), i=int(t.size), lo=lo.round(5).tolist(), span=span.round(5).tolist(), ulo=ulo.round(5).tolist(), uspan=uspan.round(5).tolist(), **extra)
    return meta, arrays

if __name__ == '__main__':
    ids = sys.argv[1:] or list(cast.CAST); blob, textures, out = bytearray(), {}, {}
    for f in OUT.glob('*'): f.unlink()
    with ProcessPoolExecutor(4) as pool:
        for id, parts, info in pool.map(person, ids):
            for meta, arrays in parts:
                tex = meta.pop('tex'); meta['map'] = textures.setdefault(tuple(tex), f't{len(textures)}.webp') if tex else None
                for k, a in arrays.items():
                    blob.extend(bytes(-len(blob) % 4)); meta[k] = len(blob); blob.extend(np.ascontiguousarray(a).tobytes())
            out[id] = dict(**info, parts=[m for m, _ in parts]); print(id, round(info['top'], 2), sum(m['n'] for m, _ in parts))
        list(pool.map(paint, [(name, *t) for t, name in textures.items()]))
    z = gzip.compress(bytes(blob), 9); (OUT / 'people.json').write_text(json.dumps(out, separators=(',', ':'))); (OUT / 'people.bin').write_bytes(z); print(len(blob), len(z), sum(f.stat().st_size for f in OUT.glob('*.webp')))
