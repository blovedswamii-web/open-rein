"""Small implicit-surface modelling kit: lofts along curves, blended ellipsoids, meshing, weights."""
import numpy as np
from scipy.spatial import cKDTree
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import map_coordinates
from skimage.measure import marching_cubes
import fast_simplification

def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def smooth(t):
    t = np.clip(t, 0, 1); return t * t * (3 - 2 * t)

class Grid:
    """z>=0 half space; everything is mirrored."""
    def __init__(s, lo, hi, h, mirror=True):
        s.lo = np.array(lo, np.float32); s.h = h; s.mirror = mirror
        s.n = [int(np.ceil((hi[i] - lo[i]) / h)) + 1 for i in range(3)]
        s.x = (lo[0] + np.arange(s.n[0]) * h).astype(np.float32)
        s.y = (lo[1] + np.arange(s.n[1]) * h).astype(np.float32)
        s.z = (lo[2] + np.arange(s.n[2]) * h).astype(np.float32)
        s.X = s.x[:, None, None]; s.Y = s.y[None, :, None]; s.Z = s.z[None, None, :]
        s.XY = np.stack(np.meshgrid(s.x, s.y, indexing='ij'), -1).reshape(-1, 2)
        s.f = np.full(s.n, 9.0, np.float32)
    def pts(s): return s.X, s.Y, s.Z

class Loft:
    """rows: x, y, z, r_front, r_back, r_lat [, p_front, p_back, zshift]  — a planar curve with asymmetric superelliptic sections.
    'front' is the side of the left-hand... normal n = rot90 of tangent, sign chosen by `nsign`."""
    def __init__(s, rows, nsign=1, m=240, p=(2.0, 2.0)):
        r = np.array([list(q) + [p[0], p[1], 0][len(q) - 6:] if len(q) < 9 else q for q in rows], float)
        t = np.r_[0, np.cumsum(np.hypot(*np.diff(r[:, :2], axis=0).T))]
        T = np.linspace(0, t[-1], m)
        s.r = np.stack([PchipInterpolator(t, r[:, i])(T) for i in range(9)], 1)
        s.t = T; s.len = t[-1]; s.knots = t
        d = np.gradient(s.r[:, :2], axis=0); d /= np.linalg.norm(d, axis=1)[:, None]
        s.d = d; s.n = nsign * np.stack([-d[:, 1], d[:, 0]], 1)
        s.tree = cKDTree(s.r[:, :2])
    def field2(s, xy, z):
        """xy (N,2), z (N,) or broadcastable -> distance-like value, param t"""
        _, i = s.tree.query(xy)
        R = s.r[i]; q = xy - R[:, :2]
        v = (q * s.n[i]).sum(1); a = (q * s.d[i]).sum(1)
        a = np.where((i == 0) | (i == len(s.r) - 1), a, 0)
        return R, v, a, s.t[i]
    def grid(s, g):
        R, v, a, t = s.field2(g.XY, None)
        def e(c): return c.reshape(g.n[0], g.n[1], 1).astype(np.float32)
        return s._ev(e(v), e(a), g.Z, *[e(R[:, k]) for k in range(2, 9)])
    @staticmethod
    def _ev(v, a, z, zc, rf, rb, rl, pf, pb, wsh):
        w = z - zc
        rv = np.where(v > 0, rf, rb); p = np.where(v > 0, pf, pb)
        # widest point can sit off the centre line (wsh)
        A = np.abs(v) / rv; B = np.abs(w) / rl
        rho = (A ** p + B ** p) ** (1 / p) + 1e-6
        q = np.sqrt(v * v + w * w) + 1e-6
        d = q * (1 - 1 / rho)
        d = np.maximum(d, -np.minimum(rv, rl))
        return np.where(a != 0, np.sqrt(np.maximum(d, 0) ** 2 + a * a) + np.minimum(d, 0) * 0, d).astype(np.float32)

def ell(P, c, r, ax=None):
    """ellipsoid; ax: 2D direction of its first radius in the xy plane (or 3 vectors as rows)"""
    x, y, z = P[0] - c[0], P[1] - c[1], P[2] - c[2]
    if ax is not None:
        ax = np.array(ax, float)
        if ax.shape == (2,):
            ax = ax / np.hypot(*ax); x, y = x * ax[0] + y * ax[1], -x * ax[1] + y * ax[0]
        else:
            u = [k / np.linalg.norm(k) for k in ax]
            x, y, z = [x * k[0] + y * k[1] + z * k[2] for k in u]
    k0 = np.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2) + 1e-6
    k1 = np.sqrt((x / r[0] ** 2) ** 2 + (y / r[1] ** 2) ** 2 + (z / r[2] ** 2) ** 2) + 1e-6
    return (k0 * (k0 - 1) / k1).astype(np.float32)

def cap(P, a, b, ra, rb=None):
    rb = ra if rb is None else rb
    a = np.array(a, float); b = np.array(b, float); ba = b - a
    x, y, z = P[0] - a[0], P[1] - a[1], P[2] - a[2]
    h = np.clip((x * ba[0] + y * ba[1] + z * ba[2]) / (ba @ ba), 0, 1)
    return (np.sqrt((x - ba[0] * h) ** 2 + (y - ba[1] * h) ** 2 + (z - ba[2] * h) ** 2) - (ra + (rb - ra) * h)).astype(np.float32)

class Vol:
    """sampled field with gradients, mirrored in z"""
    def __init__(s, g, f): s.g = g; s.f = f
    def __call__(s, p):
        q = p.copy()
        if s.g.mirror: q[:, 2] = np.abs(q[:, 2])
        return map_coordinates(s.f, ((q - s.g.lo) / s.g.h).T, order=1, mode='nearest')
    def grad(s, p, e=None):
        e = e or s.g.h * 1.2; o = []
        for i in range(3):
            d = np.zeros(3); d[i] = e; o.append(s(p + d) - s(p - d))
        n = np.stack(o, 1); return n / (np.linalg.norm(n, axis=1)[:, None] + 1e-9)

def mesh(g, f, target=None, agg=4):
    F = f
    lo = g.lo.copy()
    if g.mirror:
        F = np.concatenate([f[:, :, :0:-1], f], 2); lo[2] = g.lo[2] - (f.shape[2] - 1) * g.h
    v, t, _, _ = marching_cubes(F, 0.0, spacing=(g.h,) * 3)
    v = (v + lo).astype(np.float32); t = t.astype(np.int32)
    if target and len(t) > target:
        v, t = fast_simplification.simplify(v, t, target_count=int(target), agg=agg)
    # drop specks
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    n = len(v); A = coo_matrix((np.ones(len(t) * 3), (np.r_[t[:, 0], t[:, 1], t[:, 2]], np.r_[t[:, 1], t[:, 2], t[:, 0]])), (n, n))
    k, lab = connected_components(A, False); cnt = np.bincount(lab); keep = cnt[lab] > max(40, .01 * n)
    m = -np.ones(n, int); m[keep] = np.arange(keep.sum()); t = m[t]; t = t[(t >= 0).all(1)]
    v = v[keep]
    fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); c = v[t].mean(1)
    if (fn * c).sum() < 0 and False: t = t[:, ::-1]
    return v, t

def adjacency(n, t):
    from scipy.sparse import coo_matrix
    i = np.r_[t[:, 0], t[:, 1], t[:, 2], t[:, 1], t[:, 2], t[:, 0]]; j = np.r_[t[:, 1], t[:, 2], t[:, 0], t[:, 0], t[:, 1], t[:, 2]]
    A = coo_matrix((np.ones(len(i)), (i, j)), (n, n)).tocsr(); A.data[:] = 1
    d = np.asarray(A.sum(1)).ravel(); from scipy.sparse import diags
    return diags(1 / np.maximum(d, 1)) @ A

def ao(vol, v, n, dist=(.02, .05, .1, .18, .3)):
    o = np.zeros(len(v)); w = 1.0; tot = 0
    for d in dist:
        o += w * np.clip((d - vol(v + n * d)) / d, 0, 1); tot += w; w *= .75
    return np.clip(1 - 1.25 * o / tot, 0, 1)
