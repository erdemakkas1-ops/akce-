"""Pack the Cycles frames for the site.

  python pack_frames.py RENDER_DIR   (RENDER_DIR holds f###.png and cam_*.json from showroom_bpy.py)
writes img/film/d/f###.webp (1280 x 720), img/film/m/f###.webp (854 x 480, every 2nd frame + the last)
and img/film/manifest.json (frame count, sizes, projected tag positions per frame).
"""
import glob, json, os, sys
from PIL import Image

SRC = sys.argv[1]; ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); OUT = os.path.join(ROOT, 'img', 'film')
os.makedirs(os.path.join(OUT, 'd'), exist_ok=True); os.makedirs(os.path.join(OUT, 'm'), exist_ok=True)
files = sorted(glob.glob(os.path.join(SRC, 'f*.png'))); N = len(files)
tags = {}
for f in glob.glob(os.path.join(SRC, 'cam_*.json')): tags.update({int(k): v for k, v in json.load(open(f)).items()})
tot_d = tot_m = 0
for i, f in enumerate(files):
    im = Image.open(f).convert('RGB')
    d = os.path.join(OUT, 'd', 'f%03d.webp' % i); im.resize((1280, 720), Image.LANCZOS).save(d, 'WEBP', quality=78, method=6); tot_d += os.path.getsize(d)
    if i % 2 == 0 or i == N - 1:
        m = os.path.join(OUT, 'm', 'f%03d.webp' % i); im.resize((854, 480), Image.LANCZOS).save(m, 'WEBP', quality=70, method=6); tot_m += os.path.getsize(m)
man = dict(n=N, w=1280, h=720, mw=854, mh=480, desktop='img/film/d/', mobile='img/film/m/', mobileStep=2, tags=[tags.get(i, []) for i in range(N)])
json.dump(man, open(os.path.join(OUT, 'manifest.json'), 'w'), separators=(',', ':'))
print('frames', N, 'desktop %.1f MB' % (tot_d / 1e6), 'mobile %.1f MB' % (tot_m / 1e6))
