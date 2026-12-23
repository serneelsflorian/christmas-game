# Pixel compare of two vscene.cjs folders. usage: vdiff.py A B OUT.json. Exit 1 on any difference or missing frame.
import sys, os, json
from PIL import Image, ImageChops
A, B, O = sys.argv[1:4]
f = lambda d: {x for x in os.listdir(d) if x.endswith('.png') and not x.startswith('blind')}
a, b = f(A), f(B); rows = []
for n in sorted(a & b):
    p, q = Image.open(f'{A}/{n}').convert('RGB'), Image.open(f'{B}/{n}').convert('RGB')
    if p.size != q.size: rows.append(dict(n=n, size=[p.size, q.size])); continue
    d = ImageChops.difference(p, q).convert('L') if False else ImageChops.difference(p, q); box = d.getbbox()
    if box: r, g, bl = d.split(); m = ImageChops.lighter(ImageChops.lighter(r, g), bl); h = m.histogram(); rows.append(dict(n=n, px=sum(h[1:]), max=max(i for i, v in enumerate(h) if v), box=box))
json.dump(dict(compared=len(a & b), onlyA=sorted(a - b), onlyB=sorted(b - a), diffs=rows), open(O, 'w'), indent=1)
print(f'{len(a & b)} frames, {len(rows)} differ, only A {len(a-b)}, only B {len(b-a)}'); [print(r) for r in rows[:20]]
sys.exit(bool(rows or a ^ b or not a))
