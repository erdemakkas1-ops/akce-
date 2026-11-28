"""Pack the Cycles frames for the site.

  python pack_frames.py RENDER_DIR   (RENDER_DIR holds f###.png and cam_*.json from showroom_bpy.py)
writes img/film/d/f###.webp (1280 x 720), img/film/m/f###.webp (854 x 480, even frames + the last)
and img/film/manifest.json: frame count N, which frames exist (have / haveM) and the projected tag positions
for every frame 0..N-1 (frames that were not rendered are interpolated between their neighbours).
"""
import glob, json, os, re, sys
from PIL import Image

SRC = sys.argv[1]; N = int(sys.argv[2]) if len(sys.argv) > 2 else 120
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); OUT = os.path.join(ROOT, 'img', 'film')
os.makedirs(os.path.join(OUT, 'd'), exist_ok=True); os.makedirs(os.path.join(OUT, 'm'), exist_ok=True)
idx = sorted(int(re.search(r'f(\d+)\.png', f).group(1)) for f in glob.glob(os.path.join(SRC, 'f*.png')))
tags = {}
for f in glob.glob(os.path.join(SRC, 'cam_*.json')): tags.update({int(k): v for k, v in json.load(open(f)).items()})
have, haveM, tot_d, tot_m = [], [], 0, 0
for i in idx:
    im = Image.open(os.path.join(SRC, 'f%03d.png' % i)).convert('RGB')
    d = os.path.join(OUT, 'd', 'f%03d.webp' % i); im.resize((1280, 720), Image.LANCZOS).save(d, 'WEBP', quality=78, method=6); tot_d += os.path.getsize(d); have.append(i)
    if i % 2 == 0 or i == N - 1:
        m = os.path.join(OUT, 'm', 'f%03d.webp' % i); im.resize((854, 480), Image.LANCZOS).save(m, 'WEBP', quality=70, method=6); tot_m += os.path.getsize(m); haveM.append(i)
def tag_at(i):
    if i in tags: return tags[i]
    lo = max((j for j in tags if j < i), default=None); hi = min((j for j in tags if j > i), default=None)
    if lo is None: return tags[hi]
    if hi is None: return tags[lo]
    u = (i - lo) / (hi - lo)
    return [[a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u] for a, b in zip(tags[lo], tags[hi])]
man = dict(n=N, w=1280, h=720, mw=854, mh=480, desktop='img/film/d/', mobile='img/film/m/', have=have, haveM=haveM,
           tags=[[[round(v, 4) for v in t] for t in tag_at(i)] for i in range(N)])
json.dump(man, open(os.path.join(OUT, 'manifest.json'), 'w'), separators=(',', ':'))
print('frames', len(have), 'of', N, '| desktop %.1f MB' % (tot_d / 1e6), '| mobile %.1f MB (%d frames)' % (tot_m / 1e6, len(haveM)))
