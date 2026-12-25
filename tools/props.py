"""Townspeople and cattle."""
import numpy as np, json
from sdf import *
from pack import pack
src = open('rider.py').read(); ns = dict(globals()); exec(src[src.index("def head(g, C):"):src.index("g = Grid((-.14, 2.22, 0)")], ns); head = ns['head']
rng = np.random.RandomState(5); _g = rng.rand(24, 24, 24).astype(np.float32)
def noise(P, f):
    x, y, z = np.broadcast_arrays(P[0] * f, P[1] * f, P[2] * f); return map_coordinates(_g, [x.ravel() % 24, y.ravel() % 24, z.ravel() % 24], order=1, mode='wrap').reshape(x.shape).astype(np.float32) - .5
class B:
    def __init__(s): s.V, s.T, s.N, s.A, s.o = [], [], [], [], 0
    def part(s, g, f, mat, tris, aux=None):
        f = f.astype(np.float32); vl = Vol(g, f); v, t = mesh(g, f, tris); v = v.astype(float); n = vl.grad(v, g.h); a = ao(vl, v, n, (.01, .03, .07, .13))
        s.V.append(v); s.T.append(t + s.o); s.N.append(n); s.A.append(np.stack([a, np.full(len(v), mat / 255.), np.zeros(len(v)) if aux is None else aux(v)], 1)); s.o += len(v)
    def out(s, name): v, t, n, a = map(np.concatenate, (s.V, s.T, s.N, s.A)); print(name, len(v), len(t)); s.r = (v, t, n, a); return pack(name, v, t, n, a)
def person(kind):
    b = B(); m = np.array([1, 1, -1.]); seated = kind == 'sit'; dy = -.42 if seated else 0
    hip = np.array([0, .90 + dy, .09])
    legs = {}
    for s in (1, -1):
        if seated: k = np.array([.42, .50, .13 * s]); an = np.array([.40, .09, .13 * s])
        else: k = np.array([.02 + .02 * s, .49, .10 * s]); an = np.array([-.02 + .05 * s, .09, .105 * s])
        legs[s] = (hip * [1, 1, s], k, an)
    G = Grid((-.30, -.01, -.42), (.64, 1.66 + dy, .42), .0125, False); P = G.pts(); f = np.full(G.n, 9., np.float32)
    # trousers or skirt
    f = smin(f, ell(P, (-.01, .93 + dy, 0), (.125, .13, .165)), .04)
    if kind == 'woman': f = smin(f, Loft([(0, 1.02, 0, .115, .115, .145), (0, .85, 0, .15, .16, .19), (0, .6, 0, .18, .19, .22), (0, .42, 0, .20, .21, .245), (0, .40, 0, .20, .21, .245)], -1).grid(G), .05); f = np.maximum(f, .42 - P[1])
    else:
        for s in legs: h, k, a = legs[s]; f = smin(f, cap(P, h, k, .088, .062), .04); f = smin(f, cap(P, k, a + [0, .03, 0], .062, .058), .02)
        f = np.maximum(f, .075 - P[1])
    f = f + (np.abs(noise(P, 14)) * 2 - .5) * .012; f = np.maximum(f, P[1] - (1.02 + dy)); b.part(G, f, 1, 1100)
    if kind == 'woman':
        c = np.full(G.n, 9., np.float32)
        for s in legs: h, k, a = legs[s]; c = np.minimum(c, cap(P, k, a, .055, .036))
        b.part(G, np.maximum(c, P[1] - .47), 5, 300)
    sh = np.full(G.n, 9., np.float32)
    for s in legs: a = legs[s][2]; sh = np.minimum(sh, np.maximum(smin(ell(P, a + [.06, -.045, 0], (.135, .045, .048)), cap(P, a, a + [0, .03, 0], .046), .03), .012 - P[1]))
    b.part(G, sh, 2, 320)
    # top
    J = [(-.005, .90, 0, .135, .14, .180), (-.01, 1.0, 0, .122, .125, .162), (-.01, 1.12, 0, .118, .115, .158), (-.01, 1.26, 0, .125, .118, .172), (-.015, 1.37, 0, .110, .112, .165), (-.02, 1.43, 0, .075, .085, .10), (-.015, 1.48, 0, .055, .06, .058)]
    if kind == 'woman': J = [(q[0], q[1], 0, q[3] * .92, q[4] * .9, q[5] * (.86 if q[1] < 1.2 else .90)) for q in J]
    J = [(q[0], q[1] + dy) + tuple(q[2:]) for q in J]; f = Loft(J, -1, p=(2.3, 2.3)).grid(G)
    H = []
    for s in (1, -1):
        S = np.array([-.015, 1.385 + dy, .172 * s]);
        if kind == 'man2' and s == 1: E = np.array([.02, 1.13, .30]); W = np.array([.16, 1.02, .15])
        elif kind == 'work': E = np.array([.05, 1.13, .26 * s]); W = np.array([.27, 1.10 + .12 * (s > 0), .16 * s])
        elif seated: E = np.array([.04, 1.11 + dy, .245 * s]); W = np.array([.27, 1.02 + dy, .13 * s])
        else: E = np.array([-.03, 1.11, .235 * s]); W = np.array([.04, .87, .24 * s])
        f = smin(f, cap(P, S - [0, .012, .012 * s], E, .053, .045), .05); f = smin(f, cap(P, E, W, .047, .036), .02); H.append((W, W + (W - E) / np.linalg.norm(W - E) * .09))
    f = f + (np.abs(noise(P, 13)) * 2 - .5) * .014; f = smax(f, -cap(P, (.03, 1.53 + dy, 0), (.10, 1.36 + dy, 0), .05, .008), .01); f = np.maximum(f, .885 + dy - P[1]); b.part(G, f, 0, 1500)
    h = np.full(G.n, 9., np.float32)
    for W_, Q in H: h = np.minimum(h, smin(cap(P, W_, (W_ + Q) / 2, .024, .034), cap(P, (W_ + Q) / 2, Q, .034, .022), .02))
    b.part(G, h, 5, 260)
    g = Grid((-.15, 1.40, 0), (.15, 1.80, .11), .0062); f, q = head(g, (.012, 1.625)); v0 = len(b.V)
    def lips(v): y = v[:, 1] - 1.625; z = np.abs(v[:, 2]); return np.where(np.exp(-((y + .062) / .009) ** 4 - (z / .02) ** 4) * (v[:, 0] > .085) > .3, .5, 0) + np.where((np.exp(-((y - .034) / .006) ** 2 - ((z - .031) / .017) ** 4) > .4) & (v[:, 0] > .06), 1, 0)
    b.part(g, np.maximum(f, 1.43 - g.Y), 5, 1300, lips)
    k = ell(q, (-.014, .030, 0), (.108, .097, .086)); k = np.maximum(k, q[0] - .074 + np.abs(q[1] - .062) * .75); k = np.maximum(k, (-.10 if kind == 'woman' else -.045) - q[1] - q[0] * .25); k = np.maximum(k, -ell(q, (-.005, .0, .0775), (.022, .034, .03)))
    if kind == 'woman': k = smin(k, ell(q, (-.075, -.06, 0), (.05, .10, .07)), .04)
    b.part(g, k + noise(q, 60) * .006, 8, 500)
    for part in range(v0, len(b.V)): b.V[part] = b.V[part] + [0, dy, 0]
    return b
def cow(graze):
    b = B(); g = Grid((-1.05, 0, 0), (1.75, 1.75, .50), .016); P = g.pts()
    T = [(-.86, 1.30, 1.06, .06), (-.80, 1.38, .92, .17), (-.62, 1.41, .80, .25), (-.35, 1.385, .68, .30), (0, 1.35, .60, .34), (.30, 1.36, .60, .31), (.52, 1.38, .66, .24), (.70, 1.30, .74, .17), (.80, 1.16, .86, .06)]
    f = Loft([(x, b_ + (t - b_) * .5, 0, (t - b_) * .5, (t - b_) * .5, w, 2.3, 2.3, 0) for x, t, b_, w in T], 1).grid(g)
    f = smin(f, ell(P, (-.60, 1.33, .19), (.07, .045, .05)), .06)
    nk = [(.55, 1.12, 0, .25, .27, .15), (.80, 1.16, 0, .19, .22, .11), (1.02, 1.24, 0, .15, .16, .09), (1.12, 1.27, 0, .10, .10, .07)] if not graze else [(.55, 1.08, 0, .24, .26, .15), (.82, .86, 0, .18, .19, .11), (1.02, .58, 0, .14, .15, .09), (1.10, .46, 0, .10, .10, .07)]
    f = smin(f, Loft(nk, 1).grid(g), .09)
    O = np.array([1.12, 1.33]) if not graze else np.array([1.10, .47]); a = np.radians(-50 if not graze else -72); d = np.array([np.cos(a), np.sin(a)]); n = np.array([-d[1], d[0]]); hp = lambda u, v, w: (*(O + d * u + n * v), w)
    hd = Loft([(*(O + d * u), 0, r1, r2, w, 2.6, 2, 0) for u, r1, r2, w in [(-.06, .05, .05, .06), (0, .085, .09, .10), (.10, .09, .115, .115), (.22, .075, .10, .085), (.34, .065, .085, .072), (.43, .065, .08, .082), (.49, .05, .06, .07), (.51, .02, .03, .03)]], 1).grid(g)
    f = smin(f, hd, .05)
    for u, v, w, r in [(.13, .045, .10, .026)]: f = smin(f, ell(P, hp(u, v, w), (.04, .03, .02), d), .02)
    f = smin(f, ell(P, hp(-.01, .03, .20), (.05, .016, .11)), .02)
    fr = Loft([(.46, .95, .16, .10, .11, .08), (.45, .70, .16, .062, .065, .055), (.455, .50, .16, .050, .052, .047), (.455, .30, .16, .033, .038, .032), (.46, .17, .16, .042, .045, .04), (.48, .08, .16, .042, .042, .042), (.485, .05, .16, .04, .04, .04)], 1).grid(g)
    hi = Loft([(-.66, 1.10, .15, .17, .15, .11), (-.62, .90, .17, .13, .14, .09), (-.68, .72, .17, .07, .08, .055), (-.75, .56, .16, .05, .055, .042), (-.745, .34, .16, .034, .042, .033), (-.73, .17, .16, .042, .045, .04), (-.71, .08, .16, .042, .042, .042), (-.705, .05, .16, .04, .04, .04)], 1).grid(g)
    f = smin(f, fr, .06); f = smin(f, hi, .07); f = smin(f, ell(P, (-.48, .74, 0), (.17, .13, .13)), .05)
    F_ = lambda cx: np.maximum(np.maximum(np.sqrt(((P[0] - cx - (.09 - P[1]) * .3) / .075) ** 2 + ((P[2] - .16) / .058) ** 2) - 1, 0 * P[0] - 1) * .055, np.maximum(P[1] - .085, .004 - P[1])); f = np.minimum(f, np.minimum(F_(.48), F_(-.70)))
    f = smin(f, cap(P, (-.84, 1.34, 0), (-.93, 1.0, 0), .035, .02), .04); f = smin(f, ell(P, (-.93, .72, 0), (.035, .15, .035)), .03); f = smin(f, cap(P, (-.93, 1.0, 0), (-.935, .7, 0), .018), .01)
    def aux(v): q = v[:, :2] - O; u = q @ d; w = q @ n; return np.where(np.abs(v[:, 1]) < .085, 1., np.where((u > .43) & (np.abs(w) < .12), .8, np.where((u > .33) & (np.abs(w) < .13), .5, 0.)))
    b.part(g, f, 0, 5200, aux)
    g2 = Grid((O[0] - .15, O[1] - .15, 0), (O[0] + .30, O[1] + .32, .28), .009); P2 = g2.pts(); up = n * .5 - d
    h0 = np.array(hp(-.03, .055, .085)); h1 = h0 + [n[0] * .04 - d[0] * .02, n[1] * .04 - d[1] * .02, .09]; h2 = h1 + [up[0] * .07, up[1] * .07, .02]; h = np.minimum(cap(P2, h0, h1, .021, .017), cap(P2, h1, h2, .017, .006)); b.part(g2, h, 1, 260)
    c = np.array([nk[2][0] - .06, nk[2][1] - nk[2][4] - .05, 0]); g3 = Grid((c[0] - .12, c[1] - .12, 0), (c[0] + .12, c[1] + .12, .12), .009); P3 = g3.pts(); y = P3[1] - c[1]; r = np.sqrt((P3[0] - c[0]) ** 2 + P3[2] ** 2)
    b.part(g3, np.maximum(r - (.062 - y * .30), np.abs(y) - .062), 2, 260)
    return b
out = {}
for k in ('man', 'man2', 'work', 'sit', 'woman'): bb = person(k); out[k] = bb.out(k)
for k in (0, 1): c = cow(k); out['cow%d' % k] = c.out('cow%d' % k)
json.dump(out, open('../assets/props.json', 'w'), separators=(',', ':')); print(sum(len(q['d']) for q in out.values()))
