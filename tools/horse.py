import numpy as np, sys
from sdf import *
H = float(sys.argv[1]) if len(sys.argv) > 1 else .006
g = Grid((-1.15, -.02, 0), (1.62, 2.24, .36), H); P = g.pts()

# ---------- torso ----------
#    x     top    bottom width  p_top p_bot
TR = [(-.945,1.40,1.24,.05,2,2),(-.90,1.485,1.14,.125,2,2),(-.80,1.572,1.07,.195,2,2),(-.66,1.622,1.03,.235,1.95,2),(-.52,1.632,1.005,.25,1.9,2),(-.36,1.605,.975,.262,1.95,2.1),
      (-.16,1.572,.925,.285,2,2.15),(.04,1.558,.885,.288,2,2.15),(.18,1.575,.866,.272,1.8,2.1),(.30,1.622,.866,.24,1.5,2),(.40,1.645,.885,.21,1.45,2),(.50,1.59,.925,.19,1.6,2),(.57,1.49,.96,.15,1.8,2),(.62,1.37,1.03,.08,2,2),(.64,1.27,1.10,.03,2,2)]
rows = []
for x, t, b, w, pt, pb in TR:
    c = b + (t - b) * (.47 if x > -.45 else .47 + .16 * min(1, (-.45 - x) / .3)); rows.append((x, c, 0, t - c, c - b, w, pt, pb, 0))
torso = Loft(rows, 1); F = torso.grid(g)
def add(d, k): 
    global F; F = smin(F, d, k)
def sub(d, k):
    global F; F = smax(F, -d, k)

# ---------- neck ----------
neckR = [(.34,1.27,0,.10,.10,.06,1.8,2,0),(.42,1.345,0,.255,.26,.165,1.7,2,0),(.52,1.43,0,.235,.27,.158,1.6,2,0),(.65,1.545,0,.205,.215,.122,1.55,2.1,0),(.79,1.665,0,.183,.188,.100,1.55,2.1,0),(.92,1.768,0,.156,.162,.086,1.6,2.1,0),(1.03,1.848,0,.122,.128,.070,1.8,2,0),(1.075,1.868,0,.085,.09,.045,2,2,0),(1.10,1.88,0,.03,.03,.02,2,2,0)]
neck = Loft(neckR, 1)
add(neck.grid(g), .07)
# muscles of the forehand
add(ell(P, (.49,1.33,.112), (.25,.11,.070), (-.42,.76)), .06)           # shoulder blade and its muscles
add(ell(P, (.375,1.15,.135), (.20,.115,.085), (-.35,.85)), .06)           # triceps
add(ell(P, (.635,1.185,.12), (.115,.085,.075), (-.5,.8)), .045)           # point of shoulder
add(ell(P, (.575,1.20,.02), (.235,.165,.135), (.12,1)), .06)
add(ell(P, (.628,1.12,.082), (.13,.076,.062), (-.12,1)), .06)                       # breast
sub(ell(P, (.79,1.10,0), (.045,.13,.010)), .035)                            # furrow between the breast muscles
sub(cap(P, (.60,1.47,.215), (.71,1.27,.20), .012, .02), .06)                   # groove in front of the shoulder blade
sub(cap(P, (.26,1.33,.30), (.24,1.05,.30), .03), .06)                     # behind the shoulder
sub(cap(P, (.80,1.42,.13), (1.0,1.63,.10), .018), .045)                   # jugular groove
# quarters
add(ell(P, (-.57,1.455,.125), (.27,.15,.115), (.98,-.05)), .06)           # gluteals
add(ell(P, (-.42,1.465,.170), (.10,.06,.055), (.8,-.5)), .08)             # point of hip
sub(ell(P, (-.33,1.36,.30), (.09,.10,.05)), .07)                          # hollow of the flank
# ---------- forelimb ----------
FL = [(.385,1.12,.15,.09,.11,.07),(.41,1.0,.162,.088,.098,.076),(.43,.88,.165,.074,.075,.063),(.445,.76,.164,.054,.058,.050),(.455,.645,.163,.0385,.044,.0385),(.462,.575,.162,.043,.043,.0435),(.462,.525,.162,.0425,.046,.043),(.461,.475,.162,.030,.043,.031),
      (.460,.42,.162,.0265,.0375,.0255),(.460,.33,.162,.0262,.0355,.0245),(.463,.27,.162,.031,.040,.031),(.468,.235,.162,.034,.043,.0335),(.488,.185,.162,.0285,.034,.029),(.510,.14,.162,.029,.031,.030),(.529,.10,.162,.040,.040,.043),(.540,.07,.162,.045,.043,.047)]
fore = Loft(FL, 1); FF = fore.grid(g)
FF = smin(FF, ell(P, (.385,.90,.155), (.13,.05,.045), (-.1,1)), .03)      # flexors at the back of the forearm
FF = smin(FF, cap(P, (.428,.45,.162), (.432,.29,.162), .0125), .012)      # tendons
FF = smin(FF, ell(P, (.421,.545,.160), (.026,.015,.017), (0,1)), .03)     # bone at the back of the knee
FF = smin(FF, ell(P, (.431,.230,.162), (.02,.014,.020)), .03)             # ergot
def hoof(cx):
    X, Y, Z = P; t = np.clip(Y / .092, -.3, 1.25)
    c = cx + (1 - t) * .024; hl = .078 - .026 * t; hw = .064 - .015 * t
    a = (X - c) / hl; b = (Z - .162) / hw; heel = np.where(a < 0, 2.6, 2.0)
    rho = (np.abs(a) ** heel + np.abs(b) ** heel) ** (1 / heel)
    d = (rho - 1) * hw * .9
    return np.maximum(np.maximum(d, Y - .088), -Y).astype(np.float32)
HF1 = hoof(.532); FF = np.minimum(FF, 9)
FF = smin(np.maximum(FF, .062 - P[1]), HF1, .006)
add(FF, .05)
# ---------- hindlimb ----------
HL = [(-.60,1.32,.10,.15,.15,.10),(-.565,1.18,.135,.15,.15,.10),(-.545,1.06,.155,.135,.135,.093),(-.563,.965,.167,.103,.117,.079),(-.603,.875,.17,.078,.092,.063),(-.655,.785,.167,.060,.077,.050),(-.722,.70,.163,.044,.052,.039),(-.772,.635,.161,.044,.050,.040),(-.790,.58,.161,.044,.050,.0405),(-.787,.52,.161,.037,.045,.035),
      (-.780,.465,.161,.029,.041,.027),(-.775,.40,.161,.0275,.038,.0255),(-.770,.32,.161,.0275,.037,.0255),(-.766,.265,.161,.031,.041,.031),(-.762,.235,.161,.034,.043,.0335),(-.742,.185,.161,.0285,.034,.029),(-.720,.14,.161,.029,.031,.030),(-.701,.10,.161,.040,.040,.043),(-.690,.07,.161,.045,.043,.047)]
hind = Loft(HL, 1); HH = hind.grid(g)
HH = smin(HH, ell(P, (-.70,1.17,.125), (.25,.125,.10), (-.35,.9)), .05)   # biceps femoris
HH = smin(HH, cap(P, (-.865,1.33,.085), (-.735,.90,.13), .078, .038), .05) # semitendinosus down the back of the thigh
HH = smin(HH, ell(P, (-.685,.965,.150), (.21,.085,.068), (-.18,.95)), .06)  # calf
HH = smin(HH, ell(P, (-.43,1.13,.165), (.19,.075,.06), (.25,1)), .05)     # tensor and quadriceps
HH = smin(HH, ell(P, (-.445,.985,.172), (.06,.05,.052)), .06)             # stifle
HH = smin(HH, cap(P, (-.69,.87,.150), (-.838,.668,.157), .021, .018), .040)  # hamstring tendon
HH = smin(HH, ell(P, (-.842,.650,.157), (.040,.022,.023), (.25,1)), .03)  # point of hock
HH = smin(HH, cap(P, (-.838,.60,.159), (-.808,.29,.161), .0135), .014)    # tendons
HH = smin(HH, ell(P, (-.798,.230,.161), (.02,.014,.020)), .03)
HH = smax(HH, -ell(P, (-.755,.79,.205), (.07,.016,.012), (.6,-.8)), .04)   # hollow in front of the tendon
HF2 = hoof(-.698)
HH = smin(np.maximum(HH, .062 - P[1]), HF2, .006)
HH = smax(HH, -(P[2] - .012), .02)
add(HH, .055)
sub(cap(P, (-.40,.93,.05), (-.60,.985,.02), .02), .05)
sub(cap(P, (-.99,1.30,0), (-.90,.98,0), .010, .022), .04)                 # between the buttocks
sub(cap(P, (-.80,1.36,.275), (-.69,1.02,.29), .02), .055)                 # line between the quarter muscles
# ---------- dock ----------
add(cap(P, (-.86,1.50,0), (-.985,1.43,0), .042, .034), .05)
add(cap(P, (-.985,1.43,0), (-1.035,1.30,0), .034, .022), .01)
# ---------- head (local u down the face, v towards the forehead) ----------
HO = np.array([1.075, 1.90]); HA = np.radians(-55); hd = np.array([np.cos(HA), np.sin(HA)]); hn = np.array([-hd[1], hd[0]])
def hw(u, v): return HO + hd * u + hn * v
hp = [(-.05,.035,.055,.035),(-.02,.062,.088,.060),(.03,.078,.125,.080),(.09,.086,.160,.094),(.15,.088,.176,.099),(.21,.084,.170,.094),(.27,.076,.144,.078),(.33,.068,.114,.061),(.39,.061,.094,.050),(.45,.056,.083,.0455),(.505,.053,.079,.047),(.55,.049,.076,.0475),(.585,.040,.068,.041),(.61,.026,.054,.028),(.622,.010,.036,.012)]
rowsH = []
for u, a, b, w in hp:
    c = hw(u, 0); rowsH.append((c[0], c[1], 0, a, b, w, 2.7, 1.75, 0))
headL = Loft(rowsH, 1); HD = headL.grid(g)
def hq(u, v, w): c = hw(u, v); return (c[0], c[1], w)
he = lambda c, r, tilt=0: ell(P, hq(*c), r, (np.cos(HA + tilt), np.sin(HA + tilt)))
def hadd(d, k): 
    global HD; HD = smin(HD, d, k)
def hsub(d, k):
    global HD; HD = smax(HD, -d, k)
hadd(he((.155,-.085,.052), (.105,.082,.034), -.1), .022)     # cheek
hsub(ell(P, hq(.34,-.125,0), (.17,.03,.022), hd), .02)       # channel between the jaws
hadd(cap(P, hq(.205,.002,.083), hq(.345,-.004,.052), .008, .005), .022)   # facial crest
hsub(he((.34,.026,.079), (.09,.020,.013)), .035)              # hollow above it
hsub(he((.31,-.052,.084), (.07,.028,.014)), .035)
hadd(he((.135,.058,.074), (.043,.020,.022), .25), .016)      # brow
hsub(he((.088,.060,.089), (.028,.016,.012)), .03)            # hollow over the eye
EYE = (.176, .030, .0835)
hadd(he(EYE, (.038,.032,.0275), .1), .012)
hadd(he((.170,.053,.092), (.030,.008,.014), .22), .010)    # upper lid
hsub(ell(P, (*hw(.180, .030), .114), (.0205,.0125,.022), (np.cos(HA + .12), np.sin(HA + .12))), .005)
hsub(ell(P, hq(*EYE), (.0248,.0248,.0248)), .001)
hadd(he((.545,.012,.037), (.040,.030,.021), -.35), .014)     # nostril
hsub(he((.553,.010,.060), (.021,.0125,.020), -.75), .007)
hsub(he((.535,.026,.058), (.016,.009,.012), .5), .008)
hadd(he((.598,-.012,.012), (.024,.032,.030)), .014)          # upper lip
hadd(he((.545,-.066,.0), (.036,.026,.034)), .014)            # chin
hsub(cap(P, hq(.632,-.043,.0), hq(.52,-.049,.053), .0034), .005)          # mouth
hsub(cap(P, hq(.515,-.049,.0535), hq(.500,-.054,.0535), .0035), .008)
hadd(ell(P, hq(.035,-.105,.02), (.09,.075,.052)), .05)
add(HD, .05)
# ears
def ear():
    base = np.array(hq(-.012,.058,.043)); ax = np.array([.10,.985,.14]); ax /= np.linalg.norm(ax)
    fwd = np.array([.80,-.12,.58]); fwd -= ax * (fwd @ ax); fwd /= np.linalg.norm(fwd); sd = np.cross(ax, fwd)
    q = [P[i] - base[i] for i in range(3)]
    t = sum(q[i] * ax[i] for i in range(3)) / .172; a = sum(q[i] * fwd[i] for i in range(3)); b = sum(q[i] * sd[i] for i in range(3))
    T = np.clip(t, 0, 1); w = np.interp(T, [0,.12,.35,.6,.82,.95,1], [.026,.030,.0345,.0315,.022,.012,.007]); dp = np.interp(T, [0,.2,.5,.8,1], [.024,.022,.018,.0125,.006])
    a = a + .022 * np.sin(T * 2.4) * .6 - .008 * T
    ra = np.sqrt((a / dp) ** 2 + (b / w) ** 2) + 1e-6; q0 = np.sqrt(a * a + b * b); d = q0 * (1 - 1 / ra)
    over = np.maximum(np.maximum(-t - .05, t - 1), 0) * .172; d = np.sqrt(np.maximum(d, 0) ** 2 + over ** 2) + np.minimum(d, 0)
    ai = a - dp * .55; rin = np.sqrt((ai / (dp * 1.05)) ** 2 + (b / (w * .74)) ** 2) + 1e-6; din = np.sqrt(ai * ai + b * b) * (1 - 1 / rin); din = smax(din, ((.26 - t) * .172 - a * .8).astype(np.float32), .02); din = np.maximum(din, (t - .93) * .172)
    return smax(d, -din, .010).astype(np.float32), T
# melt the joins: smooth the field over the trunk and upper limbs, leave the head and lower legs crisp
from scipy.ndimage import gaussian_filter
Fc = np.clip(F, -.08, .08); M = np.concatenate([Fc[:, :, 24:0:-1], Fc], 2)
G1 = gaussian_filter(M, .013 / H)[:, :, 24:].astype(np.float32); G2 = gaussian_filter(M, .0045 / H)[:, :, 24:].astype(np.float32)
hx = (P[0] - HO[0]) * hd[0] + (P[1] - HO[1]) * hd[1]; hv = (P[0] - HO[0]) * hn[0] + (P[1] - HO[1]) * hn[1]
inhead = smooth((hx + .05) / .10) * smooth((P[1] - 1.2) / .1)
low = smooth((.86 - P[1]) / .22)
wb = (1 - low) * (1 - inhead); F = F * inhead + (1 - inhead) * (G1 * wb + G2 * (1 - wb)) / np.maximum(1e-6, 1)
F = np.where(P[1] < .11, np.clip(Fc, -.08, .08) * (1 - inhead) + F * inhead, F)
E_, ET = ear(); add(E_, .022)
F = F.astype(np.float32)
np.savez('/tmp/horse_field.npz', F=F, lo=g.lo, h=g.h)
if __name__ == '__main__':
    print('field', F.shape, float((F < 0).sum() * 2 * g.h ** 3), 'm3')
