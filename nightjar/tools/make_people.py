"""Builds Nightjar's cast from MakeHuman's public-domain (CC0) anatomy data. The game never runs this.
  python3 make_people.py <makehuman>/makehuman/data ../people
Each character is one gzipped file: positions, normals, roles, colours, bone weights and triangles."""
import sys, json, gzip, struct, numpy as np
from scipy.spatial import cKDTree
import fast_simplification as fs
D, OUT = sys.argv[1], sys.argv[2]
rng = np.random.default_rng(7)
# ---------- the base mesh ----------
V, UV, G, g = [], [], {}, None
for l in open(f'{D}/3dobjs/base.obj'):
    if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('vt '): UV.append([float(x) for x in l.split()[1:3]])
    elif l.startswith('g '): g = l.split()[1]
    elif l.startswith('f '):
        q = [tuple(int(y or 0) - 1 for y in x.split('/')) for x in l.split()[1:]]; G.setdefault(g, []).append(q)
V = np.array(V); UV = np.array(UV)
def quads(name): return np.array([[a[0] for a in (q if len(q) == 4 else q + [q[2]])] for q in G[name]])
SK = json.load(open(f'{D}/rigs/default.mhskel')); WT = json.load(open(f'{D}/rigs/default_weights.mhw'))['weights']
BONES = ['torso', 'head', 'armL', 'armR', 'foreL', 'foreR', 'thighL', 'thighR', 'calfL', 'calfR']
def bone(n):
    s = 'L' if n.endswith('.L') else 'R'
    if n.startswith('upperarm'): return 'arm' + s
    if n.startswith(('lowerarm', 'wrist', 'metacarpal', 'finger')): return 'fore' + s
    if n.startswith('upperleg'): return 'thigh' + s
    if n.startswith(('lowerleg', 'foot', 'toe')): return 'calf' + s
    if n.startswith(('head', 'jaw', 'neck02', 'neck03', 'eye', 'levator', 'oculi', 'orbic', 'oris', 'risor', 'special', 'tempor', 'tongue')): return 'head'
    return 'torso'
W0 = np.zeros((len(V), 10))
for n, L in WT.items():
    b = BONES.index(bone(n))
    for i, w in L: W0[i, b] += w
body = quads('body'); nb = 13380; W0[:nb] /= np.maximum(W0[:nb].sum(1, keepdims=True), 1e-9)
def target(name):
    d = np.zeros_like(V)
    for l in open(f'{D}/targets/macrodetails/{name}.target'):
        if l[0] != '#' and l.strip(): i, x, y, z = l.split(); d[int(i)] = [float(x), float(y), float(z)]
    return d
def joint(P, n): return P[SK['joints'][n]].mean(0)
# ---------- small mesh tools ----------
def normals(P, F):
    n = np.zeros_like(P); t = F[:, :3]; c = np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]])
    for k in range(3): np.add.at(n, t[:, k], c)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def tri(Q): T = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]); return T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
def compact(Q): u, inv = np.unique(Q, return_inverse=True); return u, inv.reshape(Q.shape)
def subdivide(P, Q, A):  # one smooth (Catmull-Clark style) split; A carries any other per-point data
    E = {}; n = len(P); f = P[Q].mean(1); fa = A[Q].mean(1); mids = []; ef = []
    def e(a, b, k):
        key = (min(a, b), max(a, b))
        if key not in E: E[key] = len(mids); mids.append(key); ef.append([])
        ef[E[key]].append(k); return E[key]
    R = []
    for k, q in enumerate(Q): R.append([e(q[j], q[(j + 1) % 4], k) for j in range(4)])
    m = np.array(mids); inner = np.array([len(x) == 2 for x in ef]); ep = P[m].mean(1); fm = np.array([f[x].mean(0) for x in ef]); ep2 = np.where(inner[:, None], (ep + fm) / 2, ep)
    acc = np.zeros_like(P); cnt = np.zeros(n); fac = np.zeros_like(P); fc = np.zeros(n); bd = np.zeros_like(P); bc = np.zeros(n)
    for c in (0, 1): np.add.at(acc, m[:, c], ep); np.add.at(cnt, m[:, c], 1)
    for j in range(4): np.add.at(fac, Q[:, j], f); np.add.at(fc, Q[:, j], 1)
    b = ~inner
    for c in (0, 1): np.add.at(bd, m[b, c], ep[b]); np.add.at(bc, m[b, c], 1)
    k = np.maximum(cnt, 1)[:, None]; V2 = (fac / np.maximum(fc, 1)[:, None] + 2 * acc / k + (k - 3) * P) / k; V2 = np.where(bc[:, None] > 0, (bd / np.maximum(bc, 1)[:, None] + P) / 2, V2)
    ne = len(m); NP = np.concatenate([V2, ep2, f]); NA = np.concatenate([A, A[m].mean(1), fa]); R = np.array(R); o = n + ne + np.arange(len(Q))
    return NP, np.concatenate([np.stack([Q[:, j], n + R[:, j], o, n + R[:, (j + 3) % 4]], 1) for j in range(4)]), NA
def smooth(P, Q, it, lam=.5, keep=None):
    E = np.concatenate([Q[:, [j, (j + 1) % 4]] for j in range(4)]); E = E[E[:, 0] != E[:, 1]]
    for _ in range(it):
        a = np.zeros_like(P); c = np.zeros(len(P))
        for x, y in ((0, 1), (1, 0)): np.add.at(a, E[:, x], P[E[:, y]]); np.add.at(c, E[:, x], 1)
        N = P + lam * (a / np.maximum(c, 1)[:, None] - P); P = N if keep is None else np.where(keep[:, None], P, N)
    return P
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def noise(P, f, s=0):  # cheap smooth noise from a few waves
    r = np.random.default_rng(s); o = np.zeros(len(P))
    for _ in range(6): d = r.normal(size=3); d /= np.linalg.norm(d); o += np.sin(P @ d * f * r.uniform(.6, 1.6) + r.uniform(0, 6.28))
    return o / 6
# ---------- one person ----------
class Person:
    def __init__(s, mix, height, prop=None):
        P = V.copy()
        for n, w in mix.items(): P += target(n) * w
        if prop: P += target(prop[0]) * prop[1]
        s.raw = P; lo, hi = P[:nb, 1].min(), P[:nb, 1].max(); s.k = height / (hi - lo); s.P = (P - [0, lo, 0]) * s.k; s.W = W0.copy()
        _, i = cKDTree(s.P[:nb]).query(s.P[nb:]); s.W[nb:] = W0[:nb][i]; s.near = i
        J = lambda n: joint(s.P, n); s.J = np.array([J('spine03____head') if 'spine03____head' in SK['joints'] else [0, 1, 0], J('neck02____head'), J('upperarm01.L____head'), J('upperarm01.R____head'), J('lowerarm01.L____head'), J('lowerarm01.R____head'), J('upperleg01.L____head'), J('upperleg01.R____head'), J('lowerleg01.L____head'), J('lowerleg01.R____head')])
        s.wrist = [J('wrist.L____head'), J('wrist.R____head')]; s.eye = [J('eye.L____head'), J('eye.R____head')]; s.mouth = (J('oris01____tail') + J('oris05____tail')) / 2; s.corner = [J('oris03.L____tail'), J('oris03.R____tail')]; s.ankle = J('foot.L____head')
        for a, f, sg, wi in ((2, 4, 1, 0), (3, 5, -1, 1)):  # lower the arms to the sides, with a little bend at the elbow
            s.turn([a, f], s.J[a], s.J[f] - s.J[a], np.array([sg * .16, -1, .02])); s.J[f] = s.pj; s.turn([f], s.J[f], s.wrist[wi] - s.J[f], np.array([sg * .05, -1, .20]))
        for i, n in enumerate(('L', 'R')):  # relax the fingers
            sg = 1 if n == 'L' else -1; base = lambda q: s.P[SK['joints'][q]].mean(0); w0 = s.wrist[i]; kn = [base(f'finger{k}-1.{n}____head') for k in (2, 5)]; pn = np.cross(kn[0] - w0, kn[1] - w0); pn /= np.linalg.norm(pn); pn *= np.sign(pn @ [-sg, 0, 0]) or 1
            for k in (1, 2, 3, 4, 5):
                for j, ang in zip((1, 2, 3), (.50, .72, .55) if k > 1 else (.10, .28, .35)):
                    c, e = base(f'finger{k}-{j}.{n}____head'), base(f'finger{k}-{j}.{n}____tail'); d = (e - c) / max(np.linalg.norm(e - c), 1e-9); ax = np.cross(d, pn); ax /= max(np.linalg.norm(ax), 1e-9); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); R = np.eye(3) + np.sin(ang) * K + (1 - np.cos(ang)) * K @ K; w = np.zeros(len(V))
                    for q in range(j, 4):
                        for v, x in WT.get(f'finger{k}-{q}.{n}', []): w[v] += x
                    for v in range(nb, len(V)): pass
                    w[nb:] = w[:nb][s.near]; w = np.clip(w, 0, 1)[:, None]; s.P = s.P * (1 - w) + ((s.P - c) @ R.T + c) * w
        s.parts = []; s.masks = []
    def turn(s, bones, c, a, b):
        a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); co = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); R = np.eye(3) + K + K @ K / (1 + co); w = s.W[:, bones].sum(1)[:, None]; s.P = s.P * (1 - w) + ((s.P - c) @ R.T + c) * w; f = lambda q: R @ (q - c) + c
        if len(bones) == 2: i = bones[1]; s.pj = f(s.J[i]); sd = i - 4; s.wrist[sd] = f(s.wrist[sd])
        else: s.wrist[bones[0] - 4] = f(s.wrist[bones[0] - 4])
    def add(s, P, T, role, col, W, N=None, M=None): s.masks.append(np.zeros(len(P)) if M is None else M); s.parts.append((P, normals(P, T) if N is None else N, np.full(len(P), role), np.broadcast_to(col, (len(P), 3)).astype(float), W, T))
def build(name, mix, height, sex='m', outfit='jacket', hair='short', beard=0, age=0, prop=None, crowd=False, fit=1.0):
    s = Person(mix, height, prop); P, W = s.P, s.W; hs = height / 1.75; mx, my, mz = s.mouth; ex = abs(s.eye[0][0]); ey = s.eye[0][1]; top = P[:nb, 1].max(); chinY = my - (ey - my) * .72; neckY = s.J[1][1]; face = ey - my
    # ---- skin: head, neck and hands only ----
    u, Q = compact(body); BP, BW = P[u], W[u]; head = ss(neckY - .075 * hs, neckY - .06 * hs, BP[:, 1]) * (np.abs(BP[:, 0]) < .125 * hs); hand = np.zeros(len(BP))
    for i, a in enumerate((4, 5)): d = s.wrist[i] - s.J[a]; L = np.linalg.norm(d); d /= L; hand = np.maximum(hand, ((BP - s.J[a]) @ d > L * .90) * (BW[:, a] > .6))
    N = normals(BP, tri(Q)); keep = (head > .5) | (hand > .5); uu, HQ = compact(Q[keep[Q].all(1)]); SP, SW = BP[uu], BW[uu]; isH = head[uu] > .5
    if not crowd: sm = smooth(SP, HQ, 1, .25); SP = sm if age < .5 else SP
    x, y, z = SP.T; cw = abs(s.corner[0][0] - s.corner[1][0]) / 2 + 1e-6; front = (z > s.eye[0][2] - .02 * hs) & isH; dx, dy = x / cw, (y - my) / (face * .17); lip = np.clip(1.5 - 1.25 * np.sqrt(dx ** 2 * .9 + dy ** 2), 0, 1) * front; cheek = np.exp(-((np.abs(x) - ex * 1.25) / (.022 * hs)) ** 2 - ((y - (ey * .55 + my * .45)) / (.020 * hs)) ** 2) * front; nose = np.exp(-(x / (.013 * hs)) ** 2 - ((y - (ey * .38 + my * .62)) / (.014 * hs)) ** 2) * front
    sock = np.exp(-((np.abs(x) - ex) / (.017 * hs)) ** 2 - ((y - ey - .005 * hs) / (.011 * hs)) ** 2) * front; c = np.ones((len(SP), 3)); f = sex == 'f'
    c *= 1 - lip[:, None] * ([.16, .58, .50] if f else [.20, .40, .38]); c *= 1 - cheek[:, None] * (np.array([.0, .16, .14]) if f else np.array([.02, .10, .10])); c *= 1 - nose[:, None] * [.0, .09, .09]; c *= 1 - sock[:, None] * ([.24, .30, .26] if f else [.14, .17, .15])
    jaw = ss(my + face * .50, my + face * .22, y) * ss(chinY - .030 * hs, chinY - .004 * hs, y) * ss(s.J[1][2] - .01, s.J[1][2] + .045 * hs, z) * isH * (1 - np.clip(lip * 1.6, 0, 1)); jaw *= np.clip(1 - .9 * np.exp(-((np.abs(x) - ex * .9) / (.016 * hs)) ** 2 - ((y - my - face * .42) / (.014 * hs)) ** 2), 0, 1)
    if sex == 'm': c *= 1 - jaw[:, None] * (np.array([.34, .30, .26]) if not beard else np.array([.50, .47, .43]))
    hc = np.array([0, (ey + top) / 2 - .004 * hs, s.J[1][2] + .03 * hs]); rel = (SP - hc) / (top - hc[1]); az = np.arctan2(rel[:, 0], rel[:, 2]); hl = np.interp(np.abs(az), [0, .45, .80, 1.05, 1.30, 1.50, 1.75, 2.0, 2.5, 3.15], [.16, .17, .05, -.30, -.72, -.55, -.50, -1.15, -1.75, -1.95] if not f else [.12, .12, .02, -.28, -.70, -.52, -.45, -1.0, -1.45, -1.55]) + .03 * np.sin(az * 11); scalp = ss(-.05, .12, rel[:, 1] - hl) * isH
    if hair == 'bald': scalp *= .0
    s.scalp = scalp; SN = normals(SP, tri(HQ)); s.add(SP, tri(HQ), 2, c, SW, SN, scalp * (hair != 'bald')); skin_i = len(s.parts) - 1
    full = cKDTree(BP)
    # ---- clothes, cut from the fitted suit ----
    tq = quads('helper-tights'); u, Q = compact(tq); TP, TW = P[u], W[u]
    if not crowd: TP, Q, TW = subdivide(TP, Q, TW)
    TP = smooth(TP, Q, 3 if f else 4, .5); _, i = full.query(TP); d = ((TP - BP[i]) * N[i]).sum(1); TP += N[i] * np.maximum(0, .003 - d)[:, None]; TN = normals(TP, tri(Q)); arm = TW[:, 2:6].sum(1); leg = TW[:, 6:10].sum(1); crotch = (s.J[6][1] + 0) - .07 * hs; waist = s.J[6][1] + .13 * hs; ank = s.ankle[1] + .075 * hs; hem = s.J[6][1] - .035 * hs
    fold = noise(TP * [1, 1.9, 1], 62, 3) * .55 + noise(TP * [1, 2.6, 1], 105, 4) * .45
    def near(c, r): return np.exp(-(np.linalg.norm(TP - c, axis=1) / (r * hs)) ** 2)
    bend = near(s.J[4], .10) + near(s.J[5], .10) + near(s.J[2] + [0, -.07 * hs, 0], .09) + near(s.J[3] + [0, -.07 * hs, 0], .09); kn = near(s.J[8], .12) + near(s.J[9], .12) + near([s.ankle[0], ank + .03, s.ankle[2]], .09) + near([-s.ankle[0], ank + .03, s.ankle[2]], .09); wst = np.exp(-((TP[:, 1] - waist) / (.07 * hs)) ** 2)
    tP = TP + TN * (.006 * hs + (.010 if not f else .0055) * ss(s.J[8][1] + .3 * hs, ank, TP[:, 1]) * hs + .0062 * fold * (.35 + kn))[:, None]; legs = (TP[:, 1] < waist + .02 * hs) & (TP[:, 1] > ank - .045 * hs) & (arm < .5); m = legs[Q].all(1); uu, q = compact(Q[m]); s.add(tP[uu], tri(q), 3, 1, TW[uu])
    bt = TP[:, 1] < ank + .05 * hs; bP = TP + TN * (.011 * hs); bP = np.where((bt & (TP[:, 1] < ank - .03 * hs))[:, None], bP, TP + TN * (.016 * hs)); flo = bP[:, 1] < .018 * hs; bP[:, 1] = np.where(flo, 0, bP[:, 1]); m = bt[Q].all(1); uu, q = compact(Q[m]); s.add(smooth(bP[uu], q, 1, .4), tri(q), 0, [.045, .038, .034], TW[uu])
    sh = (TP[:, 1] > waist - .03 * hs) & (arm < .35) & (TP[:, 2] > s.J[0][2] - .05 * hs); m = sh[Q].all(1); uu, q = compact(Q[m]); s.add((TP + TN * .0035 * hs + TN * .0016 * fold[:, None])[uu], tri(q), 0, [.085, .092, .10] if not f else [.16, .15, .15], TW[uu])
    thick = (.019 if not f else .0125) * hs * fit; jP = TP + TN * (thick + (.0075 if not f else .0052) * hs * fold * (.28 + bend + .45 * wst))[:, None]; jP += TN * (-.007 * wst * (1 if f else .3))[:, None] * hs
    cz = TP[:, 2] > s.J[0][2]; ny = neckY - .075 * hs; lap = np.interp(TP[:, 1], [hem, waist, waist + .10 * hs, ny, neckY], [.034, .018, .022, .074, .070]) * hs * (1 if not f else .9); gap = cz & (np.abs(TP[:, 0]) < lap) & (arm < .3); wr = np.zeros(len(TP))
    for i, a in enumerate((4, 5)): d = s.wrist[i] - s.J[a]; L = np.linalg.norm(d); d /= L; wr = np.maximum(wr, ((TP - s.J[a]) @ d > L * 1.01) * (TW[:, a] > .5))
    yt = neckY - .052 * hs; nk = (TP[:, 1] > yt) & (arm < .3) & (np.hypot(TP[:, 0], TP[:, 2] - s.J[1][2]) < .088 * hs); lowj = (TP[:, 1] < hem) & (arm < .4); jP[:, 0] = np.where(gap, np.sign(TP[:, 0] + 1e-9) * lap, jP[:, 0]); jP[:, 1] = np.where(nk, yt, np.where(lowj, hem, jP[:, 1])); sidey = (TP[Q][:, :, 0].max(1) > 0) & (TP[Q][:, :, 0].min(1) < 0); m = ~(wr > .5)[Q].any(1) & ~gap[Q].all(1) & ~nk[Q].all(1) & ~lowj[Q].all(1) & ~(sidey & gap[Q].any(1)); uu, q = compact(Q[m]); col = np.ones((len(uu), 3)); jj = jP[uu]
    lapel = ss(1.75, 1.45, np.abs(TP[uu, 0]) / np.maximum(lap[uu], 1e-4)) * cz[uu] * (TP[uu, 1] > waist + .07 * hs) * (arm[uu] < .3); jj = jj + TN[uu] * (.006 * hs * lapel)[:, None]; col *= 1 - .34 * lapel[:, None]; s.add(jj, tri(q), 1, col, TW[uu])
    # collar: a folded band round the back and sides of the neck
    K = 34; A = np.linspace(.62, 2 * np.pi - .62, K); rows = []; nc = np.array([0, neckY - .055 * hs, s.J[1][2] - .004 * hs]); ring = TP[(TP[:, 1] > ny - .015 * hs) & (TP[:, 1] < ny + .05 * hs) & (arm < .2)]; r0 = np.percentile(np.hypot(ring[:, 0], ring[:, 2] - nc[2]), 30) if len(ring) else .07; r0 = np.clip(r0, .058 * hs, .088 * hs)
    for dy, dr in ((-.020, .016), (.004, .008), (.034, .005), (.040, .011), (.030, .020), (-.002, .030), (-.006, .027)): fr = ss(1.5, .6, np.minimum(A, 2 * np.pi - A)); rows.append(np.stack([np.sin(A) * (r0 + dr * hs), nc[1] + (dy - .030 * fr) * hs, nc[2] + np.cos(A) * (r0 * 1.03 + dr * hs)], 1))
    CP = np.concatenate(rows); CQ = np.array([[i * K + j, i * K + j + 1, (i + 1) * K + j + 1, (i + 1) * K + j] for i in range(len(rows) - 1) for j in range(K - 1)]); cwt = np.zeros((len(CP), 10)); cwt[:, 0] = .75; cwt[:, 1] = .25; s.add(CP, tri(CQ), 1, [.82, .82, .82], cwt)
    suit = Q
    if outfit == 'long':  # the skirt of a long coat, open down the front
        u, Q = compact(quads('helper-skirt')); KP, KW = P[u], W[u]
        if not crowd: KP, Q, KW = subdivide(KP, Q, KW)
        KP = smooth(KP, Q, 2); cen = np.array([0, 0, s.J[6][2]]); a = np.arctan2(KP[:, 0], KP[:, 2] - cen[2]); lowy = s.J[8][1] + .05 * hs; t = ss(hem + .1 * hs, lowy, KP[:, 1]); fl = np.sin(a * 9 + noise(KP, 9, 5) * 2) * .010 * t + .012 * t; out = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); KP = KP + out * (thick * 1.05 + fl * hs)[:, None]; _, i = full.query(KP); dd = ((KP - BP[i]) * N[i]).sum(1); KP += N[i] * np.maximum(0, .016 * hs - dd)[:, None]
        ok = (KP[:, 1] > lowy) & (KP[:, 1] < hem + .06 * hs) & ~((np.abs(a) < .20 + .10 * t)); m = ok[Q].all(1); uu, q = compact(Q[m]); w = KW[uu].copy(); r = w[:, 0].copy(); tt = .42 * ss(hem, lowy, KP[uu, 1]); w = w * tt[:, None]; w[:, 0] += 1 - w.sum(1); s.add(KP[uu], tri(q), 1, 1, w)
    # belt and buckle
    Q = suit; bl = np.abs(TP[:, 1] - waist + .005 * hs) < .024 * hs; m = bl[Q].sum(1) >= 3; m &= (arm[Q] < .3).all(1); uu, q = compact(Q[m]); s.add((TP + TN * (thick * .35 + .004 * hs))[uu], tri(q), 0, [.035, .028, .022], TW[uu])
    # ---- eyes: the shader paints the iris from the direction stored in the colour ----
    for i, n in enumerate(('helper-l-eye', 'helper-r-eye')):
        u, Q = compact(quads(n)); EP = P[u]; EW = W[u]
        if not crowd: EP, Q, EW = subdivide(EP, Q, EW)
        c0 = EP.mean(0); r = np.linalg.norm(EP - c0, axis=1).max(); dr = (EP - c0) / np.linalg.norm(EP - c0, axis=1, keepdims=True); s.add(EP, tri(Q), 6, dr * .5 + .5, np.eye(10)[np.ones(len(EP), int)], dr)
    # ---- hair: flat ribbons that the shader cuts into strands. colour = across, along, random ----
    hs = (top - ey) / .118  # heads don't shrink as much as bodies do
    sP, sN, _, _, _, sT = s.parts[skin_i]; tree = cKDTree(sP); one = np.eye(10)[1]
    HP, HC, HT, HN, HW = [], [], [], [], []
    def card(pts, nr, w0, w1, r):
        pts = np.array(pts); n = len(pts); d = np.gradient(pts, axis=0); sd = np.cross(d, nr); sd /= np.maximum(np.linalg.norm(sd, axis=1, keepdims=True), 1e-9); t = np.linspace(0, 1, n); w = (w0 + (w1 - w0) * t)[:, None]; b = sum(len(x) for x in HP); HP.append(np.concatenate([pts - sd * w, pts + sd * w])); HN.append(np.concatenate([nr - sd * .35, nr + sd * .35])); HC.append(np.concatenate([np.stack([0 * t, t, 0 * t + r], 1), np.stack([0 * t + 1, t, 0 * t + r], 1)])); low = np.clip((neckY - .02 - pts[:, 1]) / (.12 * hs), 0, 1)[:, None]; ww = one * (1 - .8 * low) + np.eye(10)[0] * .8 * low; HW.append(np.concatenate([ww, ww])); HT.extend([[b + i, b + n + i, b + n + i + 1] for i in range(n - 1)] + [[b + i, b + n + i + 1, b + i + 1] for i in range(n - 1)])
    def tris_on(mask): t = sT[mask[sT].min(1) > .5]; A = np.linalg.norm(np.cross(sP[t[:, 1]] - sP[t[:, 0]], sP[t[:, 2]] - sP[t[:, 0]]), axis=1); return t, A / A.sum()
    def sample(mask, n): t, p = tris_on(mask); k = rng.choice(len(t), n, p=p); b = rng.dirichlet([1, 1, 1], n)[:, :, None]; return (sP[t[k]] * b).sum(1), (sN[t[k]] * b).sum(1)
    def grow(p, n, L, seg, dirf, lift, w0, w1, hug=.004, body_hug=True, mem=.55):
        q = p.copy(); d = dirf(p, n) * (1 - lift) + n * lift; pts = [p - n * .002]; nr = [n]; st = L / seg; nn = n
        for k in range(seg):
            g = dirf(q, nn); d = d * mem + g * (1 - mem); d /= np.linalg.norm(d); q = q + d * st; i = tree.query(q)[1]; off = (q - sP[i]) @ sN[i]; lim = hug + lift * .02 * np.sin(np.pi * (k + 1) / seg)
            if off < lim and np.linalg.norm(q - sP[i]) < .05: q = q + sN[i] * (lim - off)
            if body_hug and q[1] < neckY: j = full.query(q)[1]; o2 = (q - BP[j]) @ N[j]; q = q + N[j] * max(0, .030 * hs - o2)
            nn = sN[i] if np.linalg.norm(q - sP[i]) < .04 else nn * .8 + np.array([q[0], 0, q[2] - hc[2]]) * 2; nn = nn / np.linalg.norm(nn); pts.append(q.copy()); nr.append(nn)
        card(pts, np.array(nr), w0, w1, rng.random())
    u3 = lambda v: v / max(np.linalg.norm(v), 1e-9); den = .28 if crowd else 1
    if hair != 'bald':
        part = (.018 + .010 * rng.random()) * hs if f else 0
        def tang(v, n): return u3(v - n * (v @ n))
        back = lambda p, n: tang(np.array([np.sign(p[0]) * .25, -.25 - .9 * (p[2] < hc[2]), -1.]), n); sweep = lambda p, n: tang(np.array([(.55 if p[1] > ey + .05 * hs else .05), .10 if p[2] > hc[2] else -1.1, -1. if p[2] > hc[2] - .02 else -.35]), n)
        def down(p, n):
            if p[1] > ey + .035 * hs: return tang(np.array([np.sign(p[0] - part) * 1.1, -.35, -.55]), n)
            return u3(np.array([-np.sign(p[0]) * .30 * (p[1] < ey - .02 * hs) * (p[1] > neckY), -1., -.16 if p[2] > hc[2] else .05]))
        if hair == 'short':
            A, B = sample(scalp, int(900 * den))
            for p, n in zip(A, B): hi = ss(ey + .01 * hs, top - .03 * hs, p[1]); grow(p, n, (.016 + .034 * hi) * hs * rng.uniform(.8, 1.2), 4, sweep, .22 + .22 * hi, .0055 * hs / den ** .5, .003 * hs, body_hug=False)
        elif hair in ('long', 'bob'):
            A, B = sample(scalp, int(1500 * den)); L = (.40 if hair == 'long' else .185) * hs
            for p, n in zip(A, B): grow(p, n, (L * (.55 + .45 * ss(ey, top, p[1])) + max(0, p[1] - ey) * .6) * rng.uniform(.88, 1.06), 12 if not crowd else 6, down, .015, .0098 * hs / den ** .5, .0062 * hs / den ** .5, hug=.003 + .012 * rng.random(), mem=.25)
        elif hair == 'curls':
            A, B = sample(scalp, int(1250 * den))
            for p, n in zip(A, B):
                L = .062 * hs * rng.uniform(.7, 1.2); ph = rng.uniform(0, 6.28); t1 = u3(np.cross(n, [0, 1, .3])); t2 = np.cross(n, t1); T = np.linspace(0, 1, 9); ax = u3(n + np.array([0, -.35, -.1])); pts = [p + ax * L * q + (t1 * np.cos(ph + q * 11) + t2 * np.sin(ph + q * 11)) * .0085 * hs * min(1, q * 3) for q in T]; card(pts, np.array([u3(n + (t1 * np.cos(ph + q * 11) + t2 * np.sin(ph + q * 11)) * .6) for q in T]), .0042 * hs / den ** .5, .0028 * hs, rng.random())
        else:  # bun or ponytail: everything is pulled back to one point
            kz = np.array([0, ey + (.085 if hair == 'bun' else .045) * hs, sP[:, 2][s.scalp > .5].min() + .004 * hs]); A, B = sample(scalp, int(720 * den))
            for p, n in zip(A, B): grow(p, n, np.linalg.norm(p - kz) * 1.06, 7, lambda q, m: tang(kz - q, m) if np.linalg.norm(kz - q) > .03 else u3(kz - q), .03, .0062 * hs / den ** .5, .0034 * hs, hug=.0035, body_hug=False)
            for k in range(int((220 if hair == 'bun' else 130) * den)):
                if hair == 'bun': a, b = rng.uniform(0, 6.28), np.arccos(rng.uniform(-1, 1)); c0 = kz + [0, .008, -.022 * hs]; r = .030 * hs; f0 = lambda q: c0 + r * np.array([np.sin(b) * np.cos(a + q), np.cos(b) * np.cos(q * .6), np.sin(b) * np.sin(a + q)]); T = np.linspace(0, 1.5, 7); pts = [f0(q) for q in T]; card(pts, np.array([u3(x - c0) for x in pts]), .005 * hs, .004 * hs, rng.random())
                else: a = rng.uniform(0, 6.28); r = .016 * hs * rng.random() ** .5; T = np.linspace(0, 1, 9); L = .24 * hs * rng.uniform(.8, 1.05); pts = [kz + np.array([np.cos(a) * r * (1 - q * .4), -L * q + .02 * np.sin(q * 3) * hs, -.05 * hs * np.sin(min(1, q * 1.7) * 1.57) + np.sin(a) * r]) for q in T]; card(pts, np.array([u3(np.array([np.cos(a), .1, np.sin(a) - .6])) for _ in T]), .006 * hs, .003 * hs, rng.random())
    if beard:
        A, B = sample(np.clip(jaw * 1.6, 0, 1), int((2000 + 1300 * beard) * den)); 
        for p, n in zip(A, B): grow(p, n, (.009 + .016 * beard * ss(my, chinY, p[1])) * hs * rng.uniform(.7, 1.25), 3, lambda q, m: u3(np.array([q[0] * 2, -1., .25])), .30, .0013 * hs / den ** .5, .0006 * hs, hug=.001, body_hug=False)
    bro = np.exp(-(np.clip((np.abs(sP[:, 0]) - ex * 1.02) / (.020 * hs), -9, 9)) ** 4) * (np.abs(sP[:, 1] - (ey + (.0205 if f else .0175) * hs + .004 * hs * np.cos((np.abs(sP[:, 0]) - ex * 1.1) / (.018 * hs)))) < (.0042 if f else .0052) * hs * (1 if not crowd else 1.5)) * (sP[:, 2] > s.eye[0][2])
    if bro.sum() > 5:
        seeds = np.linspace(-1, 1, 46 if not crowd else 8)
        for sg in (-1, 1):
            for q in seeds:
                for _ in range(2 if f else 4):
                    bx = ex * 1.04 + q * .0205 * hs; by = ey + (.0205 if f else .0172) * hs + (.0042 if f else .0022) * hs * np.cos((q - .25) * 1.5) + rng.normal() * (.0007 if f else .0015) * hs * (1 - .35 * q); cand = np.nonzero((sP[:, 2] > s.eye[0][2] - .01))[0]; i = cand[np.argmin((sP[cand, 0] - sg * bx) ** 2 + (sP[cand, 1] - by) ** 2)]; n = sN[i]; p = np.array([sg * bx, by, 0.]); p[2] = sP[i, 2] - ((p[:2] - sP[i, :2]) @ n[:2]) / max(n[2], .25) + .0006; dr = u3(np.array([sg * (1 if q > -.75 else .35), .55 - .75 * (q + .4), -.25])); L = (.0078 if f else .0092) * hs * rng.uniform(.7, 1.1); card([p, p + dr * L * .5 + n * .0008, p + dr * L - n * .0004], np.array([n] * 3), (.00048 if f else .00066) * hs * (1 if not crowd else 4), .0003 * hs, 2 + rng.random() * 0)
    if not crowd:  # lashes, rooted along the lid edge
        lp = np.unique(np.concatenate([quads(k).ravel() for k in G if 'eyelashes-2' in k]));
        for i0, sg in ((0, 1), (1, -1)):
            L = P[lp[(P[lp, 0] * sg) > 0]]; c0 = s.eye[i0]; n = 54 if f else 34; X = np.linspace(L[:, 0].min(), L[:, 0].max(), n + 2)[1:-1]
            for X0 in X: cnd = L[np.argsort(np.abs(L[:, 0] - X0))[:4]]; p = cnd[np.argmin(np.linalg.norm(cnd - c0, axis=1))].copy(); p[0] = X0; dr = u3(u3(p - c0) * [.9, .25, 1] + [0, .30, .25]); ln = (.0088 if f else .0055) * hs * rng.uniform(.8, 1.15); card([p, p + dr * ln * .55, p + dr * ln + np.array([0, .0022, 0]) * hs], np.array([[0, 0, 1.]] * 3), .00045 * hs, .00012 * hs, 3)
    if HP: s.masks.append(np.zeros(sum(len(x) for x in HP))); hp = np.concatenate(HP); hn = np.concatenate(HN); s.parts.append((hp, hn / np.maximum(np.linalg.norm(hn, axis=1, keepdims=True), 1e-9), np.full(len(hp), 4), np.concatenate(HC), np.concatenate(HW), np.array(HT)))
    write(name, s, crowd, dict(height=height, eye=float(ey), joints=s.J.round(5).ravel().tolist()))
def write(name, s, crowd, meta):
    out = []; base = 0; Ps, Ns, Rs, Cs, Ws, Ts, Ms = [], [], [], [], [], [], []
    for (P, N, R, C, W, T), M in zip(s.parts, s.masks):
        if not len(P) or not len(T): print('  (empty piece in', name + ')'); continue
        r = int(R[0])
        if crowd and r in (0, 1, 2, 3) and len(T) > 260:
            p, t = fs.simplify(P.astype(np.float32), T.astype(np.int32), target_reduction=.86 if r == 2 else .62); _, i = cKDTree(P).query(p); P, T, N, C, W, R, M = p, t, N[i], C[i], W[i], R[i], M[i]
        Ps.append(P); Ms.append(M); Ns.append(N); Rs.append(R + (10 if r == 4 and False else 0)); Cs.append(C); Ws.append(W); Ts.append(T + base); base += len(P)
    P, N, R, C, W, T = (np.concatenate(x) for x in (Ps, Ns, Rs, Cs, Ws, Ts)); k = np.argsort(-W, axis=1)[:, :3]; w = np.take_along_axis(W, k, 1); w = (w / np.maximum(w.sum(1, keepdims=True), 1e-9) * 255).round(); hair = R == 4; C = np.where(hair[:, None], C / 4, C)
    head = json.dumps({**meta, 'v': len(P), 't': len(T)}).encode(); head += b' ' * (-(len(head) + 4) % 4)
    buf = struct.pack('<I', len(head)) + head + (P * 10000).round().astype('<i2').tobytes() + (b'\0\0' if len(P) % 2 else b'') + T.astype('<u4').tobytes() + (N * 127).round().astype('i1').tobytes() + R.astype('u1').tobytes() + (np.clip(C, 0, 1) * 255).round().astype('u1').tobytes() + k.astype('u1').tobytes() + w.astype('u1').tobytes() + (np.clip(np.concatenate(Ms), 0, 1) * 255).round().astype('u1').tobytes()
    open(f'{OUT}/{name}.bin', 'wb').write(gzip.compress(buf, 9, mtime=0)); print(f'{name:10} {len(P):6} points {len(T):6} triangles {len(gzip.compress(buf, 6)) // 1024:5} KB', flush=True)
def U(sex, age, mu, we): return f'universal-{sex}-{age}-{mu}muscle-{we}weight'
def man(race, mu=.9, old=0, heavy=.0): a = {U('male', 'young', 'max', 'average'): mu * (1 - old) * (1 - heavy), U('male', 'young', 'max', 'max'): mu * (1 - old) * heavy, U('male', 'young', 'average', 'average'): (1 - mu) * (1 - old), U('male', 'old', 'average', 'average'): old}; [a.update({f'{r}-male-young': w * (1 - old), f'{r}-male-old': w * old}) for r, w in race.items()]; return a
def woman(race, old=0, tone=.35): a = {U('female', 'young', 'average', 'average'): (1 - old) * (1 - tone), U('female', 'young', 'max', 'min'): (1 - old) * tone, U('female', 'old', 'average', 'average'): old}; [a.update({f'{r}-female-young': w * (1 - old), f'{r}-female-old': w * old}) for r, w in race.items()]; return a
def kid(race, grown, sex='male'): a = {U(sex, 'child', 'average', 'average'): 1 - grown, U(sex, 'young', 'average', 'min'): grown}; [a.update({f'{r}-{sex}-child': w * (1 - grown), f'{r}-{sex}-young': w * grown}) for r, w in race.items()]; return a
IDEAL = lambda sex, age='young', we='average', mu='average': (f'proportions/{sex}-{age}-{mu}muscle-{we}weight-idealproportions', .8)
CAST = {
  'bo': dict(mix=man({'caucasian': 1}, .95, .12, .25), height=1.90, hair='short', beard=.55, prop=IDEAL('male', mu='max')), 'isko': dict(mix=man({'african': 1}, 1, .10, .1), height=1.92, outfit='long', hair='short', beard=.35, prop=IDEAL('male', mu='max')),
  'ferro': dict(mix=man({'caucasian': 1}, .8, .85), height=1.80, outfit='long', hair='bald', beard=1, age=1), 'juniper': dict(mix=woman({'african': .65, 'caucasian': .35}), height=1.72, sex='f', hair='curls', prop=IDEAL('female')),
  'iris': dict(mix=woman({'caucasian': .45, 'african': .30, 'asian': .25}), height=1.73, sex='f', hair='long', prop=IDEAL('female')), 'vane': dict(mix=woman({'caucasian': .9, 'asian': .1}, .18), height=1.78, sex='f', outfit='long', hair='bob', prop=IDEAL('female')),
  'odalys': dict(mix=woman({'african': .7, 'caucasian': .3}, .72), height=1.66, sex='f', outfit='long', hair='bun', age=1), 'quill': dict(mix=woman({'caucasian': 1}, 1), height=1.60, sex='f', outfit='long', hair='bun', age=1),
  'kit': dict(mix=kid({'asian': .6, 'caucasian': .4}, .6), height=1.66, sex='y', hair='short'), 'mina': dict(mix=kid({'caucasian': .7, 'asian': .3}, .04, 'female'), height=1.22, sex='y', hair='tail'),
  'wren_boy': dict(mix=kid({'caucasian': .4, 'african': .4, 'asian': .2}, .5), height=1.60, sex='y', hair='short'), 'wren_girl': dict(mix=kid({'caucasian': .4, 'african': .4, 'asian': .2}, .5, 'female'), height=1.60, sex='y', hair='tail'),
  'crowd_m1': dict(mix=man({'caucasian': .5, 'african': .5}, .7), height=1.83, outfit='long', hair='short', crowd=True), 'crowd_m2': dict(mix=man({'caucasian': .6, 'asian': .4}, .8, .3), height=1.79, hair='short', beard=.3, crowd=True),
  'crowd_f1': dict(mix=woman({'caucasian': .5, 'asian': .5}), height=1.70, sex='f', outfit='long', hair='long', crowd=True), 'crowd_f2': dict(mix=woman({'african': .6, 'caucasian': .4}), height=1.68, sex='f', hair='bob', crowd=True),
}
import os
for n, o in CAST.items():
    if len(sys.argv) > 3 and n not in sys.argv[3:]: continue
    if o.get('prop') and not os.path.exists(f"{D}/targets/macrodetails/{o['prop'][0]}.target"): print('no', o['prop'][0]); o['prop'] = None
    build(n, **o)
