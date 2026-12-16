# Side-by-side: video frame crop (left) vs our screenshot scaled to the same size (right).
# usage: compare.py video_frame.png x0 y0 x1 y1 shot.png out.png
import sys
from PIL import Image, ImageDraw
f, x0, y0, x1, y1, shot, out = sys.argv[1], *map(int, sys.argv[2:6]), sys.argv[6], sys.argv[7]
a = Image.open(f).convert('RGB').crop((x0, y0, x1, y1))
b = Image.open(shot).convert('RGB').resize(a.size, Image.LANCZOS)
S = Image.new('RGB', (a.width * 2 + 6, a.height + 16), 'white')
S.paste(a, (0, 16)); S.paste(b, (a.width + 6, 16))
d = ImageDraw.Draw(S); d.text((4, 2), 'VIDEO', fill='black'); d.text((a.width + 10, 2), 'RECREATION', fill='black')
S.save(out)
