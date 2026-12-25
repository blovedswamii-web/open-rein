import numpy as np, base64, json
def octn(n):
    n = n / (np.abs(n).sum(1)[:, None] + 1e-9); o = n[:, :2].copy(); neg = n[:, 2] < 0
    o[neg] = (1 - np.abs(n[neg][:, [1, 0]])) * np.where(n[neg][:, :2] >= 0, 1, -1)
    return np.clip(np.round(o * 127), -127, 127).astype(np.int8)
def top4(W):
    i = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, i, 1); w /= w.sum(1)[:, None]
    q = np.floor(w * 255 + .5).astype(int); q[:, 0] += 255 - q.sum(1); return i.astype(np.uint8), q.astype(np.uint8)
def order(v, t):
    """vertex-cache friendlier order: sort triangles spatially, renumber by first use"""
    c = v[t].mean(1); k = np.floor((c - c.min(0)) / .06).astype(int); o = np.lexsort((k[:, 2], k[:, 0], k[:, 1])); t = t[o]
    u, first = np.unique(t.ravel(), return_index=True); r = np.argsort(first); m = np.empty(len(v), int); m[:] = -1; m[u[r]] = np.arange(len(u)); return u[r], m[t]
def pack(name, v, t, n, attrs, W=None):
    keep, t = order(v, t); v = v[keep]; n = n[keep]
    lo = v.min(0); sc = (v.max(0) - lo) / 65535
    b = [np.round((v - lo) / sc).astype(np.uint16).tobytes(), octn(n).tobytes()]
    b.append(np.clip(np.round(attrs[keep] * 255), 0, 255).astype(np.uint8).tobytes())
    if W is not None:
        i, w = top4(W[keep]); b += [i.tobytes(), w.tobytes()]
    assert len(v) < 65536
    b.append(t.astype(np.uint16).tobytes()); raw = b''.join(b)
    return dict(nv=len(v), nt=len(t), lo=[round(float(x), 5) for x in lo], sc=[float('%.8g' % x) for x in sc], na=attrs.shape[1], skin=W is not None, d=base64.b64encode(raw).decode())
