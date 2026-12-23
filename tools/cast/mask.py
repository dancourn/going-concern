"""One seamless skin for the head and neck: skull, nose, ears, eyelids and lips are melted into a single surface."""
import fast_simplification, numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
import body

CELL = .044
def join(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def carve(a, b, k): return -join(-a, b, k)
def egg(p, at, r):
    d = p - at; a, b = np.linalg.norm(d / r, axis=-1), np.linalg.norm(d / np.square(r), axis=-1); return a * (a - 1) / np.maximum(b, 1e-6)

def vertex_normals(v):
    f = np.concatenate([body._q[:, [0, 1, 2]], body._q[:, [0, 2, 3]]]); n = np.zeros_like(v); c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for k in range(3): np.add.at(n, f[:, k], c)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)

def mask(v, look):
    """Returns the fused surface and where the drawn features go, in decimetres."""
    ball = body.shell(v); centre = ball.mean(0); left, right = (body.joint(v, f'eye.{s}____head') for s in 'LR'); gap, ey = left[0] - right[0], (left[1] + right[1]) / 2; drop = ey - ball[:, 1].min()
    skin = np.zeros(body.N, bool); skin[body._q.ravel()] = True; neck = skin & (body.HEADW > .04) & (body.HEADW < .85); floor = body.collar(v); ear = v[body.EAR & (v[:, 0] > 0)]; tall = .27 * np.ptp(ball[:, 1]) * look.get('ears', 1); ear = ear.mean(0)
    lo = np.array([-ear[0] - .42 * tall, floor, ball[:, 2].min() - .2]); hi = np.array([ear[0] + .42 * tall, ball[:, 1].max() + .2, ball[:, 2].max() + .55 * gap]); size = np.ceil((hi - lo) / CELL).astype(int); p = np.stack(np.meshgrid(*[lo[i] + CELL * np.arange(size[i]) for i in range(3)], indexing='ij'), -1); x, y, z = p[..., 0], p[..., 1], p[..., 2]
    # The skull: distance along each direction from its middle.
    d = p - centre; far = np.linalg.norm(d, axis=-1); rays = ball - centre; reach = np.linalg.norm(rays, axis=1); near, at = cKDTree(rays / reach[:, None]).query(d / np.maximum(far, 1e-6)[..., None], k=4); w = 1 / (near + 1e-3) ** 2; f = far - (reach[at] * w).sum(-1) / w.sum(-1); f = gaussian_filter(f, 2.4)
    # The neck, taken from the body so the two meet exactly.
    n = vertex_normals(v)[neck]; near, at = cKDTree(v[neck]).query(p); throat = ((p - v[neck][at]) * n[at]).sum(-1) - .008; core = v[neck]; away = np.hypot(x - 0, z - core[:, 2].mean()) > 1.15 * np.hypot(core[:, 0], core[:, 2] - core[:, 2].mean()).max(); throat = np.where(away | (near > .7), near * np.where(away, 1, np.sign(throat)), throat); f = join(f, throat + np.maximum(0, y - ball[:, 1].min() - .25 * drop), .22)
    front = lambda a, b: surface(f, lo, size, a, b)
    # Nose and ears grow out of it.
    w_, h_, out = look.get('nose', (.13, .13, .2)); ny = ey - drop * .33; f = join(f, egg(p, [0, ny, front(0, ny) + gap * out * .2], gap * np.array([w_, h_, out])), .13 * gap)
    s = np.stack([abs(x), y, z], -1); t = np.radians(26); c, sn = np.cos(t), np.sin(t); q = s - ear; q = np.stack([q[..., 0] * c + q[..., 2] * sn, q[..., 1], -q[..., 0] * sn + q[..., 2] * c], -1); lobe = carve(egg(q, 0, tall * np.array([.15, .5, .34])), egg(q, tall * np.array([.14, .03, .05]), tall * np.array([.12, .33, .2])), .05 * tall); f = join(f, lobe, .1 * tall)
    # Eyes: a lid swells over each one, then the socket and the opening are cut.
    R = gap * .285; r = R * np.array([1, 1.14, .85]); ex = gap * .46; ez = front(ex, ey) - R * .5; eye = np.array([ex, ey, ez]); f = join(f, egg(s, eye, r * 1.3), .16 * gap); f = carve(f, egg(s, eye, r * 1.05), .03)
    hi_, lo_ = .62 - .62 * look['lid'], .72; u, k = (s[..., 0] - ex) / r[0], (y - ey) / r[1]; tilt = k - look['tilt'] * .25 * -u; e = (np.hypot(u / .9, tilt / np.where(tilt > 0, hi_, lo_)) - 1) * R * min(hi_, .8); f = carve(f, np.maximum(e, ez - z), .07)
    # Mouth: soft lips around a line or an opening.
    my, W = ey - drop * .62, gap * .52 * look.get('wide', 1); top = lambda a: my + look['curve'] * gap * .2 * ((a / W) ** 2 - .35); deep = lambda a: top(a) - look['open'] * drop * .2 * (1 - np.clip(abs(a / W), 0, 1) ** 2.6); xs = np.linspace(-W, W, 17); lips = [[a, float(b), front(a, b)] for a, b in zip(xs, top(xs))]; under = [[a, float(b), front(a, b)] for a, b in zip(xs, deep(xs))]
    g = np.maximum(np.maximum(y - top(x), deep(x) - y), abs(x) - W); ahead = z > centre[2] + .3; f = f - ahead * .045 * gap * np.exp(-(np.maximum(g, 0) / (.075 * gap)) ** 2)
    if look['open']: depth = np.interp(x, xs, [a[2] for a in lips]) - .34 * gap; f = carve(f, np.maximum(g, depth - z), .04 * gap)
    f = gaussian_filter(f, .7); vert, tri, _, _ = marching_cubes(f, 0); vert, tri = fast_simplification.simplify(vert.astype('f4'), tri.astype('i4'), target_count=13000); slope = [map_coordinates(a, vert.T, order=1, mode='nearest') for a in np.gradient(f)]; nor = np.stack(slope, 1); nor /= np.maximum(np.linalg.norm(nor, axis=1, keepdims=True), 1e-9)
    pos = lo + vert * CELL; a = pos[tri]; flip = (np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]) * nor[tri].mean(1)).sum() < 0; tri = tri[:, ::-1] if flip else tri
    ts = np.linspace(-1, 1, 13) * .86; rim = [[ex + a * r[0], ey + r[1] * (hi_ * np.sqrt(1 - (a / .9) ** 2) - look['tilt'] * .25 * a), 0] for a in ts]
    for q in rim: q[2] = max(surface(f, lo, size, q[0], q[1] + a * R) for a in (.08, .14, .2, .26))
    return dict(v=pos, tri=tri, uvt=tri, uv=(pos[:, :2] - lo[:2]) / (hi - lo)[:2], nor=nor, head=np.clip(np.interp(pos[:, 1], [floor, floor + .5 * (ball[:, 1].min() + .3 - floor), ball[:, 1].min() + .3], [.3, .6, 1]), 0, 1)), dict(lo=lo[:2], hi=hi[:2], gap=gap, ey=ey, drop=drop, eye=eye, r=r, rim=rim, lips=lips, under=under)

def surface(f, lo, size, a, b):
    """How far forward the skin is at a point on the face."""
    col = f[int(round((a - lo[0]) / CELL)), int(round((b - lo[1]) / CELL))]; i = np.flatnonzero(col < 0).max(initial=-1)
    if not 0 <= i < size[2] - 1: raise ValueError(f'No skin at {a:.2f}, {b:.2f}')
    return float(lo[2] + CELL * (i + col[i] / (col[i] - col[i + 1])))
