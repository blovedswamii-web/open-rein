import numpy as np, json, sys
import horse as Hs
from horse import *
from pack import pack
vol = Vol(g, F)
NB = 29
BONES = ['pelvis','loin','chest','neck1','neck2','neck3','head','earL','earR'] + [a + s for s in 'LR' for a in ('scap','fore','cannonF','pastF','hoofF')] + [a + s for s in 'LR' for a in ('thigh','gaskin','cannonH','pastH','hoofH')]
torsoV = Vol(g, smin(torso.grid(g), ell(P, (.585,1.20,.02), (.235,.165,.135), (.12,1)), .05)); foreV = Vol(g, FF); hindV = Vol(g, HH); earV = Vol(g, E_); earT = Vol(g, np.broadcast_to(ET, F.shape).astype(np.float32))
def curve_t(L, p): return L.t[L.tree.query(p[:, :2])[1]]
def tat(L, x, y): return L.t[L.tree.query([[x, y]])[1][0]]
def weights(v, t):
    x, y, z = v.T; W = np.zeros((len(v), NB)); side = (z > 0).astype(int)
    az = np.abs(z)
    # trunk
    a = smooth((x + .52) / .30); b = smooth((x + .20) / .34); T3 = np.stack([1 - a, a * (1 - b), a * b], 1)
    # neck chain
    tn = curve_t(neck, v); t1 = tat(neck, .52, 1.43); t2 = tat(neck, .73, 1.615); t3 = tat(neck, .92, 1.772)
    up = ((x - .56) * .72 + (y - 1.44) * .69)          # distance along the neck past its root plane
    nk = smooth((up + .17) / .30) * smooth((y - 1.12) / .3)
    s2 = smooth((tn - (t2 - .11)) / .22); s3 = smooth((tn - (t3 - .10)) / .20)
    hs = ((x - HO[0]) * .985 - (y - HO[1]) * .17); hd_ = smooth((hs + .045) / .10) * smooth((y - 1.25) / .12) * smooth((x - .85) / .1)
    W[:, :3] = T3 * (1 - nk)[:, None]
    W[:, 3] = nk * (1 - s2); W[:, 4] = nk * s2 * (1 - s3); W[:, 5] = nk * s2 * s3
    W *= (1 - hd_)[:, None]; W[:, 6] = hd_
    # ears
    e = smooth(1 - np.clip(earV(v) - .002, 0, .01) / .01) * smooth((earT(v) - .02) / .22)
    e *= (y > 1.9)
    W *= (1 - e)[:, None]
    for s in (0, 1): W[side == s, 7 + s] = e[side == s]
    # limbs
    def limb(L, V, base, js, bw, gate, topfade):
        tt = curve_t(L, v); m = smooth(.5 + (torsoV(v) - V(v)) / .07) * gate; J = [tat(L, *j) for j in js]
        S = [smooth((tt - (j - w)) / (2 * w)) for j, w in zip(J, bw)]
        ch = [1 - S[0], S[0] * (1 - S[1]), S[1] * (1 - S[2]), S[2] * (1 - S[3]), S[3]]
        ch[0] = ch[0] * topfade; m = m * np.clip(sum(ch), 0, 1)
        for k in range(5):
            for s in (0, 1): q = side == s; W[q, base + 5 * s + k] = (m * ch[k] / np.maximum(sum(ch), 1e-6))[q]
        return m
    gF = smooth((x - .08) / .12) * smooth((1.62 - y) / .3)
    # shoulder blade slides under the skin
    sc = np.clip(1.15 - (((x - .47) * -.48 + (y - 1.32) * .877) / .34) ** 2 - (((x - .47) * .877 + (y - 1.32) * .48) / .17) ** 2, 0, 1) * smooth((az - .05) / .08)
    tf = np.maximum(smooth((1.22 - y) / .3), 0)
    w0 = W.copy(); W[:] = 0
    mF = limb(fore, foreV, 9, [(.41,1.0), (.462,.55), (.468,.235), (.522,.112)], [.07,.040,.030,.014], gF, tf)
    gH = smooth((-.12 - x) / .2)
    tfh = smooth((1.45 - y) / .42)
    mH = limb(hind, hindV, 19, [(-.545,.985), (-.790,.60), (-.762,.24), (-.708,.112)], [.09,.045,.030,.014], gH, tfh)
    legs = W.copy(); mL = np.clip(legs.sum(1), 0, 1)
    sc = sc * (1 - mL) * .62
    for s in (0, 1): q = side == s; legs[q, 9 + 5 * s] += sc[q]
    mL = np.clip(legs.sum(1), 0, 1)
    W = w0 * (1 - mL)[:, None] + legs
    # relax the weights across the skin, a lot on the trunk, barely on the lower legs
    A = adjacency(len(v), t); lam = .12 + .8 * smooth((y - .75) / .3) * (1 - smooth((x - 1.02) / .06)); lam = lam * (1 - .9 * e)
    for _ in range(int(26 * (len(v) / 20000) ** .5) + 4): W = W * (1 - lam)[:, None] + (A @ W) * lam[:, None]
    return W / W.sum(1)[:, None]
def curvature(v, t, n):
    A = adjacency(len(v), t); d = A @ v - v; c = (d * n).sum(1); e = np.sqrt((d * d).sum(1)).mean() + 1e-9
    c = c / e
    for _ in range(3): c = .5 * c + .5 * (A @ c)
    return np.clip(.5 + c * 1.2, 0, 1)
out = {}
def do(name, tris):
    v, t = mesh(g, F, tris); v = v.astype(float); n = vol.grad(v, .006); a = ao(vol, v, n); W = weights(v, t); c = curvature(v, t, n)
    ear = smooth((earT(v) - .1) / .2) * smooth(1 - np.clip(earV(v) - .002, 0, .01) / .01) * (v[:, 1] > 1.95); inner = ear * smooth(((n * [.8, -.1, 0]).sum(1) + np.abs(v[:, 2]) * 0 + n[:, 2] * np.sign(v[:, 2]) * .5) * 1.5)
    out[name] = pack(name, v, t, n, np.stack([a, c, inner], 1), W); print(name, len(v), len(t)); return v, t, n, a, W
v, t, n, a, W = do('horse', 38000)
np.savez('/tmp/horse_mesh.npz', v=v, t=t, n=n, ao=a, W=W)
do('horseLo', 11000)
# ---------- tack, cut from shells lifted off the skin ----------
def rbox(x, y, c, h, r): qx = np.abs(x - c[0]) - h[0] + r; qy = np.abs(y - c[1]) - h[1] + r; return np.minimum(np.maximum(qx, qy), 0) + np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qy, 0) ** 2) - r
def seg2(x, y, a, b): ax, ay = a; bx, by = b[0] - ax, b[1] - ay; h = np.clip(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by), 0, 1); return np.sqrt((x - ax - bx * h) ** 2 + (y - ay - by * h) ** 2)
gt = Grid((-.36, .80, 0), (.50, 1.86, .40), .0052); X, Y, Z = gt.pts()
FX = vol(np.stack(np.broadcast_arrays(X, Y, Z), -1).reshape(-1, 3).astype(np.float32)).reshape(gt.n)
shell = lambda o, th: (np.abs(FX - o) - th)
sh = lambda x, y: x - (y - 1.4) * .14                      # everything is cut a little forward
pad = smax(shell(.009, .0055), rbox(sh(X, Y), Y, (.045, 1.44), (.325, .31), .09), .006)
flap = smax(shell(.021, .0055), rbox(X - (1.55 - Y) * .16, Y, (.125, 1.37), (.165, .265), .10), .006)
roll = (np.sqrt((seg2(X, Y, (.262, 1.46), (.290, 1.27)) / .024) ** 2 + (np.maximum(FX - .024, 0) / .016) ** 2) - 1) * .014
seatR = [(.315,1.640,0,.020,.05,.040,2.4,2,0),(.285,1.690,0,.022,.06,.072,2.4,2,0),(.20,1.668,0,.021,.07,.092,2.4,2,0),(.06,1.640,0,.020,.07,.115,2.6,2,0),(-.08,1.646,0,.021,.07,.150,2.6,2,0),(-.18,1.676,0,.022,.07,.165,2.6,2,0),(-.245,1.714,0,.018,.06,.150,2.4,2,0),(-.268,1.712,0,.008,.04,.12,2,2,0)]
seatL = Loft(seatR[::-1], 1)
seat = seatL.grid(gt); seat = smax(seat, -(FX - .012), .01)
sx = np.array([q[0] for q in seatR])[::-1]; sy = np.array([q[1] for q in seatR])[::-1]
panel = np.maximum(np.maximum(-(FX - .010), Y - np.interp(X, sx, sy)), np.maximum(np.abs(Z - np.interp(X, [-.25, 0, .28], [.095, .085, .065])) - np.interp(X, [-.25, 0, .28], [.055, .05, .035]), np.maximum(np.maximum(-.235 - X, X - .30), 1.42 - Y))).astype(np.float32)
saddle = smin(smin(smin(seat, panel, .03), flap, .035), roll, .012)
gir = smax(shell(.017, .005), np.maximum(np.abs(X - .262 - (Y - .9) * .05) - .042, Y - 1.22), .005)
lea = smax(shell(.031, .0035), rbox(X - (1.5 - Y) * .10, Y, (.118, 1.35), (.0145, .25), .01), .002)
parts = [(pad, 1), (np.minimum(saddle, 9), 0), (gir, 0), (lea, 0)]
from scipy.spatial import cKDTree
KT = cKDTree(v); VV = []; TT = []; NN = []; AA = []; WW = []; off = 0
def part(gr, f, mat, tris):
    global off
    f = f.astype(np.float32); f[0] = f[-1] = 9; f[:, 0] = f[:, -1] = 9; f[:, :, -1] = 9
    pv, pt = mesh(gr, f, tris); pv = pv.astype(float); vl = Vol(gr, f); pn = vl.grad(pv, gr.h * .9); q = ao(vol, pv + pn * .004, pn, (.01, .03, .06, .1))
    k = KT.query(pv, 6); w = 1 / (k[0] + .004); w /= w.sum(1)[:, None]
    VV.append(pv); TT.append(pt + off); NN.append(pn); AA.append(np.stack([q, np.full(len(pv), mat / 255.), np.zeros(len(pv))], 1)); wt = (W[k[1]] * w[..., None]).sum(1); wt[:, 9:] = 0; wt[:, 1:3] += 1e-3; WW.append(wt / wt.sum(1)[:, None]); off += len(pv); print('tack', mat, len(pv), len(pt))
for (f, m), n_ in zip(parts, (3200, 6500, 1200, 700)): part(gt, f, m, n_)
def first(c, d, far=.3, m=600):
    """first crossing of the skin going out from c along d (rows)"""
    r = np.linspace(.004, far, m); p = c[:, None] + d[:, None] * r[None, :, None]; f = vol(p.reshape(-1, 3)).reshape(len(c), m); i = np.argmax(f > 0, 1); i = np.maximum(i, 1); k = np.arange(len(c))
    R_ = np.where((f > 0).any(1), r[i], np.nan); R_ = np.where(R_ > .185, np.nan, R_); ok = ~np.isnan(R_); R_ = np.interp(k, k[ok], R_[ok]); return c + d * R_[:, None]
def strap(p, w, th=.0034, mat=0, lift=.0012, closed=False):
    global off
    for _ in range(3): q = p.copy(); q[1:-1] = .5 * p[1:-1] + .25 * (p[:-2] + p[2:]); p = q
    n_ = vol.grad(p, .006); p = p - n_ * vol(p)[:, None]
    tg = np.gradient(p, axis=0)
    if closed: tg[0] = tg[-1] = p[1] - p[-2]
    tg /= np.linalg.norm(tg, axis=1)[:, None]; sd = np.cross(tg, n_); sd /= np.linalg.norm(sd, axis=1)[:, None]
    prof = [(-1, -.6), (-1, .55), (-.86, 1), (.86, 1), (1, .55), (1, -.6)]; R = []; N_ = []
    for a_, b_ in prof:
        e = p + sd * a_ * w / 2; en = vol.grad(e, .006); e = e - en * vol(e)[:, None]; R.append(e + en * (lift + th * max(b_, 0) - (.002 if b_ < 0 else 0))); nn = sd * (a_ if abs(a_) > .9 else a_ * .25) + en * (1 if b_ > .9 else .25); N_.append(nn / np.linalg.norm(nn, axis=1)[:, None])
    m = len(p); k = len(prof); V_ = np.stack(R, 1).reshape(-1, 3); Nn = np.stack(N_, 1).reshape(-1, 3); T_ = []
    for i in range(m - 1):
        for j in range(k - 1): A_ = i * k + j; T_ += [(A_, A_ + k, A_ + 1), (A_ + 1, A_ + k, A_ + k + 1)]
    T_ = np.array(T_); 
    if (np.cross(V_[T_[:, 1]] - V_[T_[:, 0]], V_[T_[:, 2]] - V_[T_[:, 0]]) * Nn[T_[:, 0]]).sum() < 0: T_ = T_[:, ::-1]
    kk = KT.query(V_, 4)[1]; VV.append(V_); TT.append(T_ + off); NN.append(Nn); AA.append(np.stack([.75 + .25 * np.tile([0, .5, 1, 1, .5, 0], m), np.full(len(V_), mat / 255.), np.tile([0, 0, .1, .9, 1, 1], m)], 1)); WW.append(W[kk].mean(1)); off += len(V_)
h3 = lambda u, v, w: np.array([*hw(u, v), w])
def ring(u, v0, lean, th): d1 = hn * np.cos(lean) + hd * np.sin(lean); D = np.stack([d1[0] * np.cos(th), d1[1] * np.cos(th), np.sin(th)], 1); return first(np.tile(h3(u, v0, 0), (len(th), 1)), D)
def side(a_, b_, m, s_): q = np.array(a_) + (np.array(b_) - a_) * np.linspace(0, 1, m)[:, None]; return first(np.stack([*np.array([hw(*k) for k in q]).T, np.zeros(m)], 1), np.tile([0, 0, s_], (m, 1)))
full = np.linspace(-np.pi, np.pi, 49)
strap(ring(.350, -.01, .05, full), .021, .0042, closed=True)
strap(ring(.065, .0, -.12, np.linspace(-1.25, 1.25, 25)), .015)
strap(ring(-.036, -.02, -.10, np.linspace(-1.35, 1.35, 25)), .020)
strap(ring(.0, -.05, -.55, np.linspace(1.0, 2 * np.pi - 1.0, 41)), .010, .003)
for s_ in (-1, 1): strap(side((-.030, .030), (.500, -.034), 34, s_), .0135)
def torus(c, R, r, ax, m=2, ns=22, nr=7, sq=1):
    """metal ring round axis ax"""
    global off
    ax = np.array(ax, float); ax /= np.linalg.norm(ax); u = np.cross(ax, [0, 1, .1]); u /= np.linalg.norm(u); w = np.cross(ax, u)
    a_, b_ = np.meshgrid(np.arange(ns) / ns * 2 * np.pi, np.arange(nr) / nr * 2 * np.pi, indexing='ij'); d = np.cos(a_)[..., None] * u + np.sin(a_)[..., None] * w * sq
    n_ = np.cos(b_)[..., None] * d + np.sin(b_)[..., None] * ax; p = np.array(c) + d * R + n_ * r; p = p.reshape(-1, 3); n_ = n_.reshape(-1, 3)
    i, j = np.meshgrid(np.arange(ns), np.arange(nr), indexing='ij'); q = lambda i, j: (i % ns) * nr + j % nr
    tt = np.concatenate([np.stack([q(i, j), q(i + 1, j), q(i, j + 1)], -1).reshape(-1, 3), np.stack([q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)], -1).reshape(-1, 3)])
    if (np.cross(p[tt[0, 1]] - p[tt[0, 0]], p[tt[0, 2]] - p[tt[0, 0]]) @ n_[tt[0, 0]]) < 0: tt = tt[:, ::-1]
    k = KT.query(p, 3)[1]; VV.append(p); TT.append(tt + off); NN.append(n_ / np.linalg.norm(n_, axis=1)[:, None]); AA.append(np.stack([np.ones(len(p)), np.full(len(p), m / 255.), np.zeros(len(p))], 1)); WW.append(W[k].mean(1)); off += len(p)
for s_ in (-1, 1):
    b_ = hw(.510, -.044); torus((b_[0], b_[1], s_ * .0635), .030, .0032, (0, .1, 1))
v2, t2, n2, a2, W2 = map(np.concatenate, (VV, TT, NN, AA, WW))
out['tack'] = pack('tack', v2, t2, n2, a2, W2)
np.savez('/tmp/tack_mesh.npz', v=np.r_[v, v2], t=np.r_[t, t2 + len(v)], n=np.r_[n, n2], ao=np.r_[a, a2[:, 0]], col=np.r_[np.tile([.30, .13, .055], (len(v), 1)), np.array([[.05, .025, .012], [.75, .74, .70], [.7, .7, .7]])[np.round(a2[:, 1] * 255).astype(int)]])
# crest and tail-root lines for the hair
cr = []
for x in np.linspace(.40, 1.075, 28):
    ys = np.linspace(2.05, 1.5, 700); f = vol(np.stack([np.full(700, x), ys, np.zeros(700)], 1)); i = np.argmax(f < 0); cr.append([round(float(x), 4), round(float(ys[i]), 4)])
out['crest'] = cr; out['bones'] = BONES
json.dump(out, open('../assets/horse.json', 'w'), separators=(',', ':')); print('bytes', sum(len(q['d']) for q in out.values() if isinstance(q, dict)))
