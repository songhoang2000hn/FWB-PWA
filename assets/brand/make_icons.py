"""Tạo bộ icon FWB từ ảnh logo gốc (nền trắng).
Dùng: python make_icons.py <logo-source.jpg> <thư mục public> <thư mục assets/brand>
- Nền và mọi vùng trắng (lòng chữ B, khe chữ, viền sáng do JPEG) -> trong suốt bằng cách tách màu trắng (color-to-alpha).
- Riêng đế quả cầu (phần trắng + vòng xám) được giữ nguyên, đục.
"""
import sys, os, re
from collections import deque
from PIL import Image, ImageFilter
import vtracer
src, out_public, out_brand = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(out_public, exist_ok=True); os.makedirs(out_brand, exist_ok=True)
im = Image.open(src).convert('RGB'); W, H = im.size; px = im.load()

def flood(seeds, ok):
    m = bytearray(W*H); q = deque(seeds)
    while q:
        x, y = q.popleft(); i = y*W+x
        if m[i] or not ok(x, y): continue
        m[i] = 1
        if x>0: q.append((x-1,y))
        if x<W-1: q.append((x+1,y))
        if y>0: q.append((x,y-1))
        if y<H-1: q.append((x,y+1))
    return m
# nền ngoài: trắng gần tuyệt đối nối với mép ảnh (ngưỡng cao để không lọt qua viền xám nhạt của đế cầu)
border = [(x,0) for x in range(W)]+[(x,H-1) for x in range(W)]+[(0,y) for y in range(H)]+[(W-1,y) for y in range(H)]
bg = flood(border, lambda x,y: min(px[x,y]) >= 246)
# đế cầu: vùng ít bão hoà (trắng/xám) không thuộc nền, nối với một điểm trong lòng đế cầu
lowsat = lambda r,g,b: max(r,g,b)-min(r,g,b) < 40 and min(r,g,b) > 150
seed = (int(W*0.32), int(H*0.79))
assert lowsat(*px[seed]), f'điểm mồi đế cầu không nằm trên vùng trắng: {px[seed]}'
cork_flags = flood([seed], lambda x,y: not bg[y*W+x] and lowsat(*px[x,y]))
cork = Image.frombytes('L', (W, H), bytes(255 if v else 0 for v in cork_flags)).filter(ImageFilter.MaxFilter(3))

out = Image.new('RGBA', (W, H)); op = out.load(); ck = cork.load()
for y in range(H):
    for x in range(W):
        r, g, b = px[x, y]
        if ck[x, y]: op[x, y] = (r, g, b, 255); continue
        a = max(255-r, 255-g, 255-b) / 255  # tách trắng ra khỏi màu
        if a < 0.06: op[x, y] = (0, 0, 0, 0); continue
        un = lambda c: max(0, min(255, round((c - (1-a)*255) / a)))
        op[x, y] = (un(r), un(g), un(b), round(a*255))
# cắt sát và đặt vào khung vuông
bbox = out.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()
logo = out.crop(bbox); lw, lh = logo.size
def place(size, scale, bgcol=None):
    c = Image.new('RGBA', (size, size), bgcol or (0,0,0,0))
    s = scale*size/max(lw, lh); l = logo.resize((max(1,round(lw*s)), max(1,round(lh*s))), Image.LANCZOS)
    c.alpha_composite(l, ((size-l.width)//2, (size-l.height)//2)); return c
master = place(1024, 0.92); master.save(f'{out_brand}/logo-1024.png')
# SVG: vector hoá bản trong suốt (alpha đã làm cứng để không sinh viền)
KEY = (255, 0, 255)  # màu khoá cho vùng trong suốt, xoá khỏi SVG sau khi vector hoá
hard = Image.new('RGB', master.size, KEY); hard.paste(master.convert('RGB'), mask=master.getchannel('A').point(lambda v: 255 if v >= 110 else 0))
hard.save(f'{out_brand}/.hard.png')
cfg = vtracer.Config(mode='spline', hierarchical='cutout', filter_speckle=16, color_precision=6, layer_difference=12, max_colors=10, corner_threshold=60, length_threshold=5.0, splice_threshold=45, path_precision=1)
vtracer.convert_file(f'{out_brand}/.hard.png', f'{out_brand}/logo.svg', cfg); os.remove(f'{out_brand}/.hard.png')
svg = open(f'{out_brand}/logo.svg').read()
svg = re.sub(r'<\?xml[^>]*>\s*|<!--[^>]*-->\s*', '', svg).replace('width="1024" height="1024"', 'viewBox="0 0 1024 1024"')
def is_key(h): r, g, b = int(h[1:3],16), int(h[3:5],16), int(h[5:7],16); return r > 180 and b > 180 and g < 100
svg = re.sub(r'<path[^>]*fill="(#[0-9A-Fa-f]{6})"[^>]*/>\s*', lambda m: '' if is_key(m.group(1)) else m.group(0), svg)
open(f'{out_brand}/logo.svg', 'w').write(svg); open(f'{out_public}/favicon.svg', 'w').write(svg)
white = (255,255,255,255)
for s in (64, 192, 512): place(s, 0.92).save(f'{out_public}/pwa-{s}x{s}.png')
place(512, 0.70, white).save(f'{out_public}/maskable-icon-512x512.png')
place(180, 0.82, white).convert('RGB').save(f'{out_public}/apple-touch-icon-180x180.png')
place(256, 0.96).save(f'{out_public}/favicon.ico', sizes=[(16,16),(32,32),(48,48)])
place(32, 0.96).save(f'{out_public}/favicon-32x32.png')
print('bbox', bbox, 'svg bytes', len(svg), 'paths', svg.count('<path'))
