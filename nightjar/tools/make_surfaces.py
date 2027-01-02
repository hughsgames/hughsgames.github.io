"""Packs four photographed surfaces into the two pictures Nightjar loads. The game never runs this.
  python3 make_surfaces.py <folder of Poly Haven 1k JPGs> ../surfaces
detail.webp: colour relative to the surface's own average, so the city's palette decides the actual colour.
relief.webp: red and green are the bumps, blue is roughness. Each is a strip of four, in LAYERS order, bottom row first."""
import sys, os, numpy as np
from PIL import Image
SRC, OUT = sys.argv[1], sys.argv[2]; N = 1024
LAYERS = ['marble_01', 'concrete_wall_008', 'asphalt_02', 'granite_tile']
def load(k, m): return np.asarray(Image.open(os.path.join(SRC, f'{k}_{m}.jpg')).convert('RGB').resize((N, N), Image.LANCZOS)).astype(np.float32)[::-1] / 255
C, R = [], []
for k in LAYERS:
    c = load(k, 'Diffuse') ** 2.2; g = c.mean(2, keepdims=True); c = g + (c - g) * .3; c /= c.mean()
    C.append(np.sqrt(np.clip(c / 3, 0, 1)))
    n = load(k, 'nor_gl'); n[..., 2] = load(k, 'Rough')[..., 0]; R.append(n); print(k, 'roughness', n[..., 2].mean().round(2), 'contrast', c.std().round(2))
for name, L, q in (('detail', C, 80), ('relief', R, 84)):
    p = os.path.join(OUT, name + '.webp'); Image.fromarray((np.concatenate(L) * 255).round().astype('u1')).save(p, quality=q, method=6); print(name, os.path.getsize(p) // 1024, 'KB')
