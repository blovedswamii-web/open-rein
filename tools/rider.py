import numpy as np, json
from sdf import *
from pack import pack
rng = np.random.RandomState(3)
_g = rng.rand(32, 32, 32).astype(np.float32)
def noise(x, y, z):
    x, y, z = np.broadcast_arrays(x, y, z); return map_coordinates(_g, [x.ravel() % 32, y.ravel() % 32, z.ravel() % 32], order=1, mode='wrap').reshape(x.shape).astype(np.float32) - .5
def folds(P, a, f=(1, 1, 1)):
    n = noise(P[0] * f[0], P[1] * f[1], P[2] * f[2]); return (np.abs(n) * 2 - .5) * a
HIP = np.array((.0,1.775,.090)); KNEE = np.array((.285,1.505,.262)); ANK = np.array((.085,1.135,.290)); BALL = np.array((.225,1.125,.312))
SHO = np.array((-.012,2.195,.158)); ELB = np.array((.045,1.930,.205)); WRI = np.array((.285,1.862,.098)); HAN = np.array((.355,1.850,.078))
PEL = np.array((-.02,1.79,0)); LUM = np.array((-.015,1.93,0)); CHE = np.array((-.02,2.07,0)); NEC = np.array((-.012,2.265,0)); HEA = np.array((.015,2.365,0))
BN = ['pelvis','spine','chest','neck','head'] + [a + s for s in 'LR' for a in ('uarm','farm','hand')] + [a + s for s in 'LR' for a in ('thigh','shin','foot')]
SEG = [(PEL, LUM), (LUM, CHE), (CHE, NEC), (NEC, HEA), (HEA, HEA + [0, .2, 0])]
lim = [(SHO, ELB), (ELB, WRI), (WRI, HAN)], [(HIP, KNEE), (KNEE, ANK), (ANK, BALL)]
M = np.array([1, 1, -1])
for L in lim:
    for s in (M, 1): SEG += [(a * s, b * s) for a, b in L]
# order: arms L, arms R, legs L, legs R
def weigh(v, allow, rad):
    D = np.full((len(v), len(BN)), 9.)
    for i in allow:
        a, b = SEG[i]; ba = b - a; h = np.clip(((v - a) @ ba) / (ba @ ba), 0, 1); D[:, i] = np.linalg.norm(v - a - h[:, None] * ba, axis=1) / rad.get(i, .06)
        if i > 4: D[(v[:, 2] * a[2]) < -.0, i] = 9
    W = np.exp(-(D - D.min(1)[:, None]) * 6); W[D > 8] = 0; return W / W.sum(1)[:, None]
V = []; T = []; N = []; A = []; W = []; off = 0
def part(g, f, mat, tris, allow, rad={}, relax=6, aux=None):
    global off
    f = f.astype(np.float32); vl = Vol(g, f); v, t = mesh(g, f, tris); v = v.astype(float); n = vl.grad(v, g.h * .9); a = ao(vl, v, n, (.008, .02, .05, .09))
    w = weigh(v, allow, rad); adj = adjacency(len(v), t)
    for _ in range(relax): w = .4 * w + .6 * (adj @ w)
    V.append(v); T.append(t + off); N.append(n); A.append(np.stack([a, np.full(len(v), mat / 255.), np.zeros(len(v)) if aux is None else aux(v)], 1)); W.append(w); off += len(v); print(mat, len(v), len(t))
z3 = lambda p, s=1: (p[0], p[1], p[2] * s)
Hh = .0065
# --- breeches (1)
g = Grid((-.24, 1.30, 0), (.40, 1.98, .36), Hh); P = g.pts()
f = ell(P, (-.03,1.80,.02), (.115,.115,.135)); f = smin(f, ell(P, (-.07,1.775,.066), (.090,.095,.080)), .05)
f = smin(f, cap(P, HIP + [.0,.0,.012], KNEE - [.0,-.012,.01], .092, .060), .05); f = smin(f, ell(P, (.10,1.71,.155), (.17,.085,.075), (.72,-.62)), .05)
f = smin(f, cap(P, KNEE, KNEE + (ANK - KNEE) * .40, .056, .043), .03); f = smin(f, ell(P, KNEE + [.022,.006,.004], (.045,.05,.045)), .03)
f += folds(P, .006, (26, 26, 26)) * np.exp(-(((P[0] - .02) ** 2 + (P[1] - 1.74) ** 2) / .02)) + folds(P, .004, (30, 30, 30)) * np.exp(-(((P[0] - .25) ** 2 + (P[1] - 1.47) ** 2) / .008))
f = np.maximum(f, P[1] - 1.93)
part(g, f, 1, 4200, [0,1,11,12,14,15], {0: .13, 1: .12, 11: .08, 12: .055, 14: .08, 15: .055})
# --- boots (2)
g = Grid((-.06, 1.02, .16), (.34, 1.50, .40), .005, False); P = g.pts()
top = KNEE + (ANK - KNEE) * .12; calf = KNEE + (ANK - KNEE) * .36
b = cap(P, top, calf, .0625, .060); b = smin(b, ell(P, calf + [-.010,-.005,0], (.12,.056,.057), (.42,.9)), .05); b = smin(b, cap(P, calf, ANK + [.004,.03,0], .055, .0385), .03)
b = smin(b, cap(P, ANK + [.0,.0,0], ANK + [-.030,-.022,-.003], .038, .034), .02); b = smin(b, ell(P, (.150,1.128,.300), (.095,.040,.039), (.99,-.03)), .025); b = smin(b, ell(P, (.235,1.118,.314), (.062,.032,.042), (1,.02)), .02)
ax = (top - calf) / np.linalg.norm(top - calf); cut = (P[0] - top[0]) * ax[0] + (P[1] - top[1]) * ax[1] + (P[2] - top[2]) * ax[2]
b = smax(b, cut, .004); b += folds(P, .005, (34, 60, 34)) * np.exp(-(((P[0] - .105) ** 2 + (P[1] - 1.19) ** 2) / .003))
sole = smax(np.maximum(np.minimum(ell(P, (.150,1.112,.300), (.115,.05,.043)), ell(P, (.235,1.105,.314), (.066,.05,.046))), np.maximum(P[1] - 1.094, 1.082 - P[1])), -9 + 0 * P[0], .001)
heel = np.maximum(np.sqrt((P[0] - .052) ** 2 + (P[2] - .287) ** 2) - .034, np.maximum(P[1] - 1.10, 1.062 - P[1]))
b = np.minimum(b, smin(sole, heel, .004))
fb = b.astype(np.float32); vl = Vol(g, fb); v, t = mesh(g, fb, 2600); v = v.astype(float); n = vl.grad(v, .0045); aa = ao(vl, v, n, (.008, .02, .05)); w = weigh(v, [15, 16], {15: .05, 16: .045}); adj = adjacency(len(v), t)
for _ in range(5): w = .4 * w + .6 * (adj @ w)
for s in (1, -1):
    ww = w if s == 1 else w[:, [0,1,2,3,4,8,9,10,5,6,7,14,15,16,11,12,13]]
    V.append(v * [1, 1, s]); T.append((t if s == 1 else t[:, ::-1]) + off); N.append(n * [1, 1, s]); A.append(np.stack([aa, np.full(len(v), 2 / 255.), np.zeros(len(v))], 1)); W.append(ww); off += len(v)
# --- jacket (0)
g = Grid((-.30, 1.62, 0), (.36, 2.36, .36), Hh); P = g.pts()
J = [(-.03,1.68,0,.200,.205,.240),(-.032,1.76,0,.176,.182,.222),(-.030,1.84,0,.132,.136,.172),(-.026,1.92,0,.103,.100,.134),(-.026,2.00,0,.110,.104,.142),(-.030,2.09,0,.122,.112,.155),(-.034,2.17,0,.112,.112,.150),(-.034,2.23,0,.080,.090,.105),(-.026,2.275,0,.060,.066,.064),(-.020,2.30,0,.055,.06,.057)]
jl = Loft(J, -1, p=(2.4, 2.4)); f = jl.grid(g)
f = smin(f, ell(P, (.052,2.09,.062), (.048,.060,.054)), .055)                                   # chest
f = smin(f, cap(P, (-.030,2.225,.055), SHO + [.0,-.004,-.006], .052, .062), .05)
f = smin(f, cap(P, SHO, ELB, .061, .049), .03); f = smin(f, cap(P, ELB, WRI - (HAN - WRI) * .1, .049, .0335), .02); f = smin(f, ell(P, ELB + [-.012,-.005,.002], (.045,.045,.043)), .03)
aw = np.exp(-(((P[0] - ELB[0]) ** 2 + (P[1] - ELB[1]) ** 2 + (P[2] - ELB[2]) ** 2) / .010)); f += folds(P, .010, (30, 30, 30)) * aw
f += folds(P, .008, (12, 34, 12)) * np.exp(-((P[1] - 1.90) / .06) ** 2)
f = np.maximum(f, 1.695 + .10 * smooth((P[0] + .02) / .14) + .02 * np.abs(P[2]) - P[1])                 # hem, cut away in front
f = np.maximum(f, -cap(P, (-.045, 1.60, 0), (-.045, 1.80, 0), .02, .004) - np.where(P[0] < -.1, 0, 9))  # vent
f = smax(f, -ell(P, (-.02,1.66,0), (.15,.16,.18)), .008)
f = smax(f, -cap(P, (.03,2.36,0), (.125,2.15,0), .058, .008), .010)                             # neck opening
f = np.maximum(f, -cap(P, NEC - [0,.02,0], HEA, .052))
f = np.minimum(f, np.maximum(np.abs(jl.grid(g) - .006) - .0045, np.maximum(np.abs((P[1] - 2.240) + (P[0]) * .55) - .030, .034 + (2.24 - P[1]) * .1 - P[2] - (P[0] < 0) * 9.)) + .0)   # collar
part(g, f, 0, 7500, [0,1,2,5,6,8,9], {0: .16, 1: .13, 2: .14, 5: .055, 6: .045, 8: .055, 9: .045})
# --- gloves (3): closed hands round the rein, thumb on top
g = Grid((.24, 1.76, .02), (.44, 1.94, .16), .0036, False); P = g.pts(); d = (HAN - WRI) / np.linalg.norm(HAN - WRI)
h = cap(P, WRI - d * .025, WRI + d * .02, .032, .029); h = smin(h, ell(P, HAN + [-.012,.0,.0], (.042,.043,.0235), (d[0], d[1])), .02)
for k in range(4):
    yk = 1.874 - k * .0185; a = HAN + [.018 - k * .003, yk - 1.850, .010]; m = a + [.024, 0, -.012]; e = a + [.004, 0, -.030]; r = .0098 - .0006 * k
    h = smin(h, np.minimum(cap(P, a, m, r), cap(P, m, e, r)), .005)
h = smin(h, np.minimum(cap(P, HAN + [-.030,.026,-.006], HAN + [.0,.040,-.012], .0125, .0115), cap(P, HAN + [.0,.040,-.012], HAN + [.027,.036,-.012], .0112, .0095)), .007)
fb = h.astype(np.float32); vl = Vol(g, fb); v, t = mesh(g, fb, 2000); v = v.astype(float); n = vl.grad(v, .003); aa = ao(vl, v, n, (.004, .01, .02)); w = weigh(v, [9, 10], {9: .035, 10: .045})
for s in (1, -1):
    ww = w if s == 1 else w[:, [0,1,2,3,4,8,9,10,5,6,7,14,15,16,11,12,13]]
    V.append(v * [1, 1, s]); T.append((t if s == 1 else t[:, ::-1]) + off); N.append(n * [1, 1, s]); A.append(np.stack([aa, np.full(len(v), 3 / 255.), np.zeros(len(v))], 1)); W.append(ww); off += len(v)
# --- stock / shirt (4)
g = Grid((-.12, 2.12, 0), (.14, 2.36, .10), .0045); P = g.pts()
f = np.maximum(cap(P, NEC - [0,.05,0], HEA, .056, .050), np.maximum(P[1] - 2.318 - P[0] * .1, 2.16 - P[1])); f = smin(f, ell(P, (.062,2.225,0), (.026,.05,.032), (.35,-.9)), .02); f += folds(P, .003, (20, 90, 20))
part(g, f, 4, 700, [2, 3, 4], {2: .1})
# --- head (5): c is the centre of the skull
def head(g, C):
    X, Y, Z = g.pts(); P = (X - C[0], Y - C[1], Z)
    f = ell(P, (-.012,.035,0), (.096,.088,.074)); f = smin(f, ell(P, (.022,.005,0), (.074,.085,.064)), .03)
    f = smin(f, ell(P, (.034,-.045,.012), (.052,.058,.043)), .03); f = smin(f, cap(P, (-.005,-.055,.050), (.070,-.092,.012), .017, .017), .030)   # jaw
    f = smin(f, ell(P, (.076,-.090,0), (.018,.016,.020)), .016)                                                                               # chin
    f = smin(f, ell(P, (.056,-.018,.043), (.026,.020,.020)), .025)                                                                            # cheekbone
    f = smax(f, -ell(P, (.098,.014,.034), (.022,.013,.020)), .016)                                                                            # eye socket
    f = smin(f, cap(P, (.076,.033,.012), (.068,.031,.046), .009, .007), .014)                                                                 # brow
    f = smin(f, cap(P, (.084,.018,0), (.107,-.026,0), .0068, .0092), .013); f = smin(f, ell(P, (.099,-.031,.0095), (.0105,.0075,.0068)), .006)  # nose
    f = smax(f, -ell(P, (.100,-.0385,.0065), (.006,.004,.0035)), .003)
    f = smin(f, ell(P, (.084,-.057,.0), (.0125,.0062,.021)), .007); f = smin(f, ell(P, (.083,-.0675,.0), (.0125,.0070,.018)), .007)              # lips
    f = smax(f, -cap(P, (.103,-.0620,0), (.082,-.0608,.023), .0016), .0025)
    f = smax(f, -ell(P, (.098,-.047,0), (.010,.009,.004)), .006)
    EY = (.0745,.0125,.0325); f = smin(f, ell(P, EY, (.0145,.0125,.0165)), .006); f = smax(f, -ell(P, (.0905,.0118,.0335), (.012,.0043,.0120)), .002); f = smax(f, -ell(P, EY, (.0122,.0122,.0122)), .001)
    f = smin(f, np.maximum(np.abs(ell(P, (-.012,.000,.0765), (.019,.030,.013), (.2,1))) - .0032, .070 - P[2]), .005)                             # ear
    f = smin(f, cap(P, (-.022,-.06,0), (-.040,-.16,0), .048, .052), .030)
    return f, P
g = Grid((-.14, 2.22, 0), (.17, 2.56, .11), .0034); C = (.018, 2.425); f, Q = head(g, C)
def lip(v):
    x, y, z = v[:, 0] - C[0], v[:, 1] - C[1], np.abs(v[:, 2]); l = np.exp(-((y + .0622) / .0095) ** 4 - (z / .021) ** 4) * (x > .078); br = np.exp(-((y - .0345 + (z - .03) * .10) / .0042) ** 2 - ((z - .031) / .0165) ** 4) * (x > .05); return np.where(l > .3, .5, 0) + np.where(br > .35, 1., 0)
part(g, np.maximum(f, 2.235 - g.Y), 5, 7000, [3, 4], {3: .07, 4: .05}, 4, lip)
# eyes: white 6, iris 7
def ball(c, r, m1, ns=14):
    global off
    th, ph = np.meshgrid(np.linspace(0, np.pi, ns), np.linspace(0, 2 * np.pi, ns * 2 + 1), indexing='ij'); d = np.stack([np.cos(th), np.sin(th) * np.cos(ph), np.sin(th) * np.sin(ph)], -1).reshape(-1, 3)
    k = 2 * ns + 1; i, j = np.meshgrid(np.arange(ns - 1), np.arange(2 * ns), indexing='ij'); q = (i * k + j).ravel(); tt = np.concatenate([np.stack([q, q + k, q + 1], 1), np.stack([q + 1, q + k, q + k + 1], 1)])
    if (np.cross(d[tt[60, 1]] - d[tt[60, 0]], d[tt[60, 2]] - d[tt[60, 0]]) @ d[tt[60, 0]]) < 0: tt = tt[:, ::-1]
    V.append(np.array(c) + d * r); T.append(tt + off); N.append(d); A.append(np.stack([np.ones(len(d)), np.full(len(d), m1 / 255.), th.ravel() / np.pi], 1)); w = np.zeros((len(d), len(BN))); w[:, 4] = 1; W.append(w); off += len(d)
for s in (-1, 1): ball((C[0] + .0745, C[1] + .0125, .0325 * s), .0118, 6)
# --- hair (8): swept back into a low bun
g = Grid((-.20, 2.28, 0), (.12, 2.56, .11), .004); P = g.pts(); q = (P[0] - C[0], P[1] - C[1], P[2])
f = ell(q, (-.016,.030,0), (.101,.090,.0795)); f = np.maximum(f, (q[0] - .030 + (q[1] - .03) * .1)); f = np.maximum(f, -.052 - q[1] - q[0] * .25); f = smin(f, ell(q, (-.112,-.028,0), (.036,.040,.043)), .015); f = np.maximum(f, -ell(q, (-.012,.0,.0765), (.022,.034,.03)))
f += noise(q[0] * 30, q[1] * 160, q[2] * 160) * .003
part(g, f, 8, 1700, [4])
# --- helmet (9) with peak, and harness (10)
g = Grid((-.16, 2.40, 0), (.22, 2.62, .13), .0042); P = g.pts(); q = (P[0] - C[0], P[1] - C[1], P[2])
o = ell(q, (-.014,.036,0), (.119,.108,.096)); f = np.maximum(o, -ell(q, (-.014,.030,0), (.106,.096,.083))); rim = .038 - q[0] * .02 - q[1]; rim = np.where(q[0] < -.03, rim - (-.03 - q[0]) * .5, rim); f = smax(f, rim, .003)
pk = np.maximum(np.abs(q[1] - .043 + (q[0] - .09) * .16 + q[2] ** 2 * 5) - .0045, np.maximum(np.sqrt(((q[0] - .045) / .118) ** 2 + (q[2] / .092) ** 2) - 1, .075 - q[0]) * .09); f = smin(f, pk, .008); f = np.minimum(f, ell(q, (-.014,.146,0), (.012,.004,.012)))
part(g, f, 9, 3600, [4])
g = Grid((-.14, 2.28, 0), (.12, 2.50, .11), .0032); f, q = head(g, C); s2 = np.abs(f - .0035) - .0022
def sg(a, b): ax_, ay_ = a; bx_, by_ = b[0] - ax_, b[1] - ay_; h = np.clip(((q[0] - ax_) * bx_ + (q[1] - ay_) * by_) / (bx_ ** 2 + by_ ** 2), 0, 1); return np.sqrt((q[0] - ax_ - bx_ * h) ** 2 + (q[1] - ay_ - by_ * h) ** 2)
st = np.minimum(np.minimum(sg((.030,.05), (.016,-.06)), sg((-.045,.03), (.016,-.06))), sg((.016,-.06), (.040,-.125))) - .0065
part(g, np.maximum(s2, st), 10, 900, [4])
v, t, n, a, w = map(np.concatenate, (V, T, N, A, W))
out = dict(rider=pack('rider', v, t, n, a, w), bones=BN, seg=[[list(map(float, np.round(p, 4))) for p in s] for s in SEG])
json.dump(out, open('../assets/rider.json', 'w'), separators=(',', ':')); print('rider', len(v), len(t), len(out['rider']['d']))
C_ = np.array([[.012,.02,.045],[.78,.74,.65],[.012,.011,.010],[.03,.017,.010],[.85,.85,.82],[.62,.36,.25],[.8,.78,.74],[.1,.2,.3],[.09,.045,.02],[.010,.010,.012],[.01,.01,.01]])
m = np.round(a[:, 1] * 255).astype(int); col = C_[m].copy(); col[(m == 5) & (a[:, 2] > .4) & (a[:, 2] < .8)] = [.42, .12, .10]; col[(m == 5) & (a[:, 2] > .8)] = [.12, .06, .03]; col[(m == 6) & (a[:, 2] < .19)] = [.08,.13,.16]; col[(m == 6) & (a[:, 2] < .08)] = 0
np.savez('/tmp/rider_mesh.npz', v=v, t=t, n=n, ao=a[:, 0], col=col)
