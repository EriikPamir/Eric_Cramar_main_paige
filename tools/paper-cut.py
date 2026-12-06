"""Generates the layered paper-cut SVG snippets used across the site
(hero banners, About card, final CTA corners, footer strip, shared defs).

Run:  python3 tools/paper-cut.py OUTDIR
It writes one .svg snippet per shape into OUTDIR. To change a shape, tweak
its wave() parameters below, regenerate, and paste the new <svg> over the
matching one in the HTML (they're marked by their class names, e.g.
"paper-corner--tr"). Colors are NOT baked in — every layer is filled from
the --pg-* tokens in css/variables.css, so recoloring needs no regeneration.
No dependencies beyond Python 3."""
import math, os, sys

def catmull(points, closed=False):
    """Smooth path through points (Catmull-Rom -> cubic Bezier)."""
    pts = points[:]
    n = len(pts)
    segs = []
    rng = range(n) if closed else range(n - 1)
    for i in rng:
        p0 = pts[(i - 1) % n] if closed else pts[max(i - 1, 0)]
        p1 = pts[i]
        p2 = pts[(i + 1) % n] if closed else pts[i + 1]
        p3 = pts[(i + 2) % n] if closed else pts[min(i + 2, n - 1)]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        segs.append("C%.1f %.1f %.1f %.1f %.1f %.1f" % (c1 + c2 + p2))
    return segs

def wave(kind, W, H, base, amp, cycles, phase, tilt=0, n=9, amp2=0):
    """kind: 'bottom' fills below the curve, 'top' fills above it."""
    pts = []
    for j in range(n):
        x = -20 + (W + 40) * j / (n - 1)
        t = x / W
        y = base + tilt * t + amp * math.sin(2 * math.pi * cycles * t + phase) \
            + amp2 * math.sin(2 * math.pi * cycles * 2.3 * t + phase * 1.7)
        pts.append((x, y))
    edge = H + 40 if kind == "bottom" else -40
    d = "M%.1f %.1f L%.1f %.1f " % (-20, edge, pts[0][0], pts[0][1])
    d += " ".join(catmull(pts))
    d += " L%.1f %.1f Z" % (W + 20, edge)
    return d

def blob(cx, cy, r, wobble, phase, n=8):
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        rr = r * (1 + wobble * math.sin(3 * a + phase) + wobble * 0.5 * math.cos(2 * a - phase))
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a) * 0.82))
    d = "M%.1f %.1f " % pts[0] + " ".join(catmull(pts, closed=True)) + " Z"
    return d

def svg(W, H, layers, cls, par="xMidYMid slice", shadow="up"):
    out = ['<svg class="%s" viewBox="0 0 %d %d" preserveAspectRatio="%s" aria-hidden="true" focusable="false">' % (cls, W, H, par)]
    for color, d, sh in layers:
        f = sh or shadow
        out.append('  <path class="paper-%s" filter="url(#paper-shadow-%s)" d="%s"/>' % (color, f, d))
    out.append("</svg>")
    return "\n".join(out)

S = {}

# ---- Hero: three vertical banners (300 x 600), as in the reference ----
W, H = 300, 600
S["banner1"] = svg(W, H, [
    ("gray-light", wave("bottom", W, H, 300, 30, 1.05, 0.4, -50), None),
    ("teal", wave("bottom", W, H, 345, 34, 1.1, 0.9, -40, amp2=6), None),
    ("gray", wave("bottom", W, H, 395, 30, 1.15, 1.4, -30), None),
    ("coral", wave("bottom", W, H, 440, 30, 1.2, 1.9, -20, amp2=5), None),
    ("teal-light", wave("bottom", W, H, 492, 24, 1.25, 2.4, -10), None),
    ("coral", blob(92, 548, 52, 0.12, 0.6), None),
], "paper-art paper-sheet")

S["banner2"] = svg(W, H, [
    ("gray-light", wave("top", W, H, -70, 22, 1.0, 0.2, 330), "down"),
    ("teal", wave("top", W, H, -95, 22, 1.05, 0.7, 285, amp2=5), "down"),
    ("coral", wave("top", W, H, -120, 20, 1.1, 1.2, 240), "down"),
    ("gray", wave("top", W, H, -140, 18, 1.15, 1.7, 195), "down"),
    ("teal-light", wave("top", W, H, -160, 16, 1.2, 2.2, 150), "down"),
    ("gray-light", wave("bottom", W, H, 690, 20, 1.0, 2.6, -280), None),
    ("coral", wave("bottom", W, H, 710, 20, 1.05, 3.1, -245, amp2=4), None),
    ("teal", wave("bottom", W, H, 730, 18, 1.1, 3.6, -205), None),
    ("teal-light", wave("bottom", W, H, 752, 16, 1.15, 4.1, -165), None),
], "paper-art paper-sheet")

S["banner3"] = svg(W, H, [
    ("gray-light", wave("top", W, H, 250, 30, 1.1, 0.5, 20), "down"),
    ("teal-light", wave("top", W, H, 212, 30, 1.15, 1.0, 15, amp2=5), "down"),
    ("teal", wave("top", W, H, 172, 28, 1.2, 1.5, 10), "down"),
    ("gray", wave("top", W, H, 132, 24, 1.25, 2.0, 5, amp2=4), "down"),
    ("coral", wave("top", W, H, 96, 22, 1.3, 2.5, 0), "down"),
    ("teal-light", wave("top", W, H, 58, 18, 1.35, 3.0, -5), "down"),
], "paper-art paper-sheet")

# ---- Final CTA card: two corner stacks (520 x 300 each) ----
W, H = 520, 300
S["corner_tr"] = svg(W, H, [
    ("gray-light", wave("top", W, H, -150, 18, 1.0, 0.3, 430), "down"),
    ("teal", wave("top", W, H, -175, 18, 1.05, 0.8, 380, amp2=5), "down"),
    ("coral", wave("top", W, H, -200, 16, 1.1, 1.3, 330), "down"),
    ("gray", wave("top", W, H, -220, 15, 1.15, 1.8, 280), "down"),
    ("teal-light", wave("top", W, H, -240, 14, 1.2, 2.3, 230), "down"),
], "paper-art paper-corner paper-corner--tr", "xMaxYMin meet")
S["corner_bl"] = svg(W, H, [
    ("gray-light", wave("bottom", W, H, 60, 18, 1.0, 2.0, 420), None),
    ("coral", wave("bottom", W, H, 90, 18, 1.05, 2.5, 380, amp2=5), None),
    ("teal", wave("bottom", W, H, 120, 16, 1.1, 3.0, 335), None),
    ("gray", wave("bottom", W, H, 150, 15, 1.15, 3.5, 290), None),
    ("teal-light", wave("bottom", W, H, 180, 14, 1.2, 4.0, 245), None),
], "paper-art paper-corner paper-corner--bl", "xMinYMax meet")

# ---- About portrait (300 x 400): waves along the bottom ----
W, H = 300, 400
S["about"] = svg(W, H, [
    ("gray-light", wave("bottom", W, H, 262, 22, 1.1, 0.6, -30), None),
    ("teal", wave("bottom", W, H, 292, 22, 1.15, 1.1, -20, amp2=4), None),
    ("coral", wave("bottom", W, H, 322, 20, 1.2, 1.6, -10), None),
    ("teal-light", wave("bottom", W, H, 352, 16, 1.25, 2.1, 0), None),
], "paper-art paper-about", "xMidYMax slice")

# ---- Footer strip (1440 x 120), stretched to full width ----
W, H = 1440, 120
S["footer"] = svg(W, H, [
    ("gray-light", wave("bottom", W, H, 34, 14, 2.2, 0.3, 0, amp2=4), None),
    ("teal", wave("bottom", W, H, 52, 14, 2.4, 1.1, 0, amp2=4), None),
    ("coral", wave("bottom", W, H, 70, 12, 2.6, 1.9, 0, amp2=3), None),
    ("footer", wave("bottom", W, H, 88, 10, 2.8, 2.7, 0, amp2=3), None),
], "paper-art paper-strip", "none")

DEFS = """<svg class="paper-defs" width="0" height="0" aria-hidden="true" focusable="false">
  <defs>
    <filter id="paper-shadow-up" x="-20%" y="-30%" width="140%" height="160%" color-interpolation-filters="sRGB">
      <feDropShadow dx="0" dy="-3" stdDeviation="5" style="flood-color: var(--paper-shadow); flood-opacity: var(--paper-shadow-opacity)"/>
    </filter>
    <filter id="paper-shadow-down" x="-20%" y="-30%" width="140%" height="160%" color-interpolation-filters="sRGB">
      <feDropShadow dx="0" dy="4" stdDeviation="5" style="flood-color: var(--paper-shadow); flood-opacity: var(--paper-shadow-opacity)"/>
    </filter>
%s
  </defs>
</svg>"""
grads = []
for name in ["teal", "teal-light", "coral", "gray", "gray-light", "footer"]:
    grads.append('    <linearGradient id="pg-%s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color: var(--pg-%s-1)"/><stop offset="1" style="stop-color: var(--pg-%s-2)"/></linearGradient>' % (name, name, name))
S["defs"] = DEFS.replace("%s", "\n".join(grads))

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
for k, v in S.items():
    open(os.path.join(out, k + ".svg"), "w").write(v + "\n")
print("wrote", ", ".join(S))
