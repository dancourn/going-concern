"""Shapes, stylizes, dresses and poses one person from the MakeHuman base mesh. Lengths are decimetres."""
import numpy as np
from scipy.sparse import csr_matrix, diags, identity
from scipy.sparse.linalg import spsolve
from mhio import rd, target, CAT

BM, B = rd('base.pack')
BASE = B['positions'].reshape(-1, 3).astype(float); N = len(BASE)
BONES = {b['name']: i for i, b in enumerate(BM['bones'])}
W = np.zeros((N, len(BONES))); np.add.at(W, (np.repeat(np.arange(N), np.diff(B['wOff'])), B['wBone']), B['wVal'])
W /= np.where(W.sum(1, keepdims=True) > 0, W.sum(1, keepdims=True), 1)
HEADISH = np.zeros(len(BONES))
for n in BONES:
    p = n
    while p and p != 'head': p = BM['bones'][BONES[p]]['parent']
    if p == 'head': HEADISH[BONES[n]] = 1
for n, k in {'neck03': .72, 'neck02': .4, 'neck01': .12}.items(): HEADISH[BONES[n]] = k
HEADW = W @ HEADISH

def pull(v, name, k):
    i, d = target(name); v[i] += d * k

def shape(c):
    v = BASE.copy(); sex, age, weight, muscle, tall = c['sex'], c['age'], c.get('weight', .5), c.get('muscle', .5), c.get('tall', .5)
    mix = lambda t: {'min': max(0, 1 - 2 * t), 'average': 1 - abs(2 * t - 1), 'max': max(0, 2 * t - 1)}
    for a, ka in {'young': 1 - age, 'old': age}.items():
        for race, kr in c['race'].items(): pull(v, f'macrodetails/{race}-{sex}-{a}', ka * kr)
        for m, km in mix(muscle).items():
            for w, kw in mix(weight).items():
                k = ka * km * kw; tag = f'{sex}-{a}-{m}muscle-{w}weight'
                if k: pull(v, f'macrodetails/universal-{tag}', k); pull(v, f'macrodetails/height/{tag}-' + ('max' if tall > .5 else 'min') + 'height', k * abs(tall - .5) * 2)
    for n, k in c.get('face', {}).items():
        for name in {n.replace('*', 'l'), n.replace('*', 'r')}: pull(v, name, k)
    return v

def joint(v, n): return v[BM['joints'][n]].mean(0)

_q = B['faceVerts'].reshape(-1, 4).astype(int); _q = _q[(B['regions'][_q] != 255).all(1)]
def ball(times):
    """A sphere of evenly spread points: directions, triangles, edges."""
    g = (1 + 5 ** .5) / 2; v = [np.array(p, float) / np.hypot(1, g) for p in [(-1, g, 0), (1, g, 0), (-1, -g, 0), (1, -g, 0), (0, -1, g), (0, 1, g), (0, -1, -g), (0, 1, -g), (g, 0, -1), (g, 0, 1), (-g, 0, -1), (-g, 0, 1)]]
    f = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    for _ in range(times):
        half, out = {}, []
        def mid(a, b):
            k = (min(a, b), max(a, b))
            if k not in half: m = v[a] + v[b]; half[k] = len(v); v.append(m / np.linalg.norm(m))
            return half[k]
        for a, b, c in f: x, y, z = mid(a, b), mid(b, c), mid(c, a); out += [(a, x, z), (b, y, x), (c, z, y), (x, y, z)]
        f = out
    f = np.array(f); return np.array(v), f, np.unique(np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), axis=1), axis=0)
RAYS, SHELL, _e = ball(4)
_a = csr_matrix((np.ones(2 * len(_e)), np.concatenate([_e, _e[:, ::-1]]).T), (len(RAYS), len(RAYS))); _l = csr_matrix(_a.multiply(1 / _a.sum(1))) - identity(len(RAYS), format='csr'); BEND = (_l.T @ _l).tocsc()
EAR = np.zeros(N, bool)
for s in 'lr': EAR[target(f'ears/{s}-ear-scale-incr')[0]] = True
SKULL = HEADW > .97

def outside(v, centre):
    """How far the head reaches from its centre in every direction, and which triangle is outermost there."""
    f = np.concatenate([_q[:, [0, 1, 2]], _q[:, [0, 2, 3]]]); f = f[(HEADW[f] > .3).all(1) & ~EAR[f].any(1)]; a = v[f[:, 0]] - centre; e1, e2 = v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]; far, hit = np.zeros(len(RAYS)), np.full(len(RAYS), -1); n = np.cross(e1, e2); q = np.cross(a, e1); r = np.cross(a, e2)
    for i, d in enumerate(RAYS):
        det = -(n @ d); det = np.where(abs(det) < 1e-12, 1e-12, det); u, w, t = (r @ d) / -det * -1, (q @ d) / -det, -(n * a).sum(1) / det
        ok = (u >= -1e-6) & (w >= -1e-6) & (u + w <= 1 + 1e-6) & (t > 0)
        if ok.any(): k = np.flatnonzero(ok)[t[ok].argmax()]; far[i], hit[i] = t[k], f[k, 0]
    return far, hit

def shell(v):
    """A clean cartoon head: follows the skull under the hair, melts the face into one smooth form."""
    head = v[SKULL]; eye = joint(v, 'eye.L____head'); chin = joint(v, 'jaw____tail'); centre = np.array([0, (head[:, 1].max() + chin[1]) / 2, (head[:, 2].max() + head[:, 2].min()) / 2]); far, hit = outside(v, centre); p = centre + RAYS * far[:, None]; tall = head[:, 1].max() - chin[1]
    trust = np.where(p[:, 1] > eye[1] + .16 * tall, 1., .03); trust[RAYS[:, 2] < -.1] = 1.
    face = ((p[:, 0] / (abs(eye[0]) * 2.3)) ** 2 + ((p[:, 1] - (eye[1] - .13 * tall)) / (.3 * tall)) ** 2 < 1) & (RAYS[:, 2] > .2); trust[face] = 0
    trust[(hit < 0) | (HEADW[hit] < .9) | (p[:, 1] < chin[1] - .03 * tall)] = 0
    ear = v[EAR & (v[:, 0] > 0)].mean(0); trust[np.linalg.norm(abs(p) * [1, 1, 0] + p * [0, 0, 1] - ear, axis=1) < .16 * tall] = 0
    r = spsolve((BEND + diags(trust * 1.5 + 1e-7)).tocsc(), trust * 1.5 * far + 1e-7 * far[trust > 0].mean()); return centre + RAYS * r[:, None]

def stylize(v, c):
    """Film proportions: big head, big hands, slight body."""
    base = joint(v, 'neck02____head'); big = np.array(c.get('head', (1.5, 1.44, 1.46))) * 1.2; v = v + (v - base) * (big - 1) * HEADW[:, None]
    v[:, 0] *= 1 - (1 - HEADW) * (1 - c.get('slim', .94) * .95)
    for s in 'LR':
        h = joint(v, f'wrist.{s}____head'); hw = W[:, [i for b, i in BONES.items() if b.endswith('.' + s) and b.startswith(('wrist', 'metacarpal', 'finger'))]].sum(1); v = v + (v - h) * .3 * hw[:, None]
    return v

def turn(a, b):
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); x = np.cross(a, b); K = np.array([[0, -x[2], x[1]], [x[2], 0, -x[0]], [-x[1], x[0], 0]]); return np.eye(3) + K + K @ K / (1 + a @ b)
def axis(u, t):
    u = u / np.linalg.norm(u); K = np.array([[0, -u[2], u[1]], [u[2], 0, -u[0]], [-u[1], u[0], 0]]); return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K

def pose(v, arms, curl=.32):
    """`arms` gives, per side, the directions the upper and lower arm point."""
    M, at = {}, {n: joint(v, n) for n in BM['joints']}
    def solve(name):
        if name in M: return M[name]
        b = BM['bones'][BONES[name]]; P = solve(b['parent']) if b['parent'] else np.eye(4); h = at[b['head']]; R = np.eye(3); s = name[-1]
        for part, k in (('upperarm', 0), ('lowerarm', 1)):
            if name == f'{part}01.{s}': R = np.linalg.inv(P[:3, :3]) @ turn(P[:3, :3] @ (at[f'{part}02.{s}____tail'] - h), np.array(arms[s][k], float)) @ P[:3, :3]
        if name.startswith(('finger2', 'finger3', 'finger4', 'finger5')): R = axis(at[f'finger5-1.{s}____head'] - at[f'finger2-1.{s}____head'], (-1 if s == 'L' else 1) * curl)
        L = np.eye(4); L[:3, :3] = R; L[:3, 3] = h - R @ h; M[name] = P @ L; return M[name]
    for n in BONES: solve(n)
    return np.einsum('vb,bij->vij', W, np.stack([M[n] for n in BONES]))

def put(M, v): return np.einsum('vij,vj->vi', M[:, :3, :3], v) + M[:, :3, 3]

def fan(sizes, a):
    if (sizes == 4).all(): q = a.reshape(-1, 4).astype(int); return np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
    out, o = [], 0
    for k in sizes.astype(int):
        out += [[a[o], a[o + j], a[o + j + 1]] for j in range(1, k - 1)]; o += k
    return np.array(out, int)

def fit(file, v, M):
    """Drapes a garment, hair or eyes over the shaped body, carrying its pose and morphs."""
    m, a = rd(file); n = m['vertexCount']; refs = a['refs'].reshape(n, 3).astype(int); w = a['weights'].reshape(n, 3); s = np.ones(3)
    for k, e in enumerate(m['scale']):
        if e: s[k] = abs(v[e[0]][k] - v[e[1]][k]) / e[2]
    rest = np.einsum('ni,nij->nj', w, v[refs]) + a['offsets'].reshape(n, 3) * s; total = w.sum(1, keepdims=True); wn = w / np.where(abs(total) > 1e-6, total, 1)
    return dict(v=put(np.einsum('ni,niab->nab', wn, M[refs]), rest), tri=fan(a['faceSizes'], a['faceVerts']), uvt=fan(a['faceSizes'], a['faceUVs']), uv=a['uvs'].reshape(-1, 2), head=np.clip(np.einsum('ni,ni->n', wn, HEADW[refs]), 0, 1), hide=a['deleteVerts'].astype(int))

def collar(v):
    """The height where the body's skin hands over to the mask."""
    return v[abs(HEADW - .3) < .08][:, 1].mean()

def skin(v, M, hide):
    # From the neck up, mask.py takes over.
    q, u = B['faceVerts'].reshape(-1, 4).astype(int), B['faceUVs'].reshape(-1, 4).astype(int); gone = np.zeros(N, bool); gone[hide] = True; keep = (B['regions'][q] != 255).all(1) & ~gone[q].all(1) & (v[q, 1] < collar(v) + .1).any(1); q, u = q[keep], u[keep]
    return dict(v=put(M, v), tri=np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]), uvt=np.concatenate([u[:, [0, 1, 2]], u[:, [0, 2, 3]]]), uv=B['uvs'].reshape(-1, 2), head=np.clip(HEADW, 0, 1))

def item(kind, id): return next(x for x in CAT[kind] if x['id'] == id)
