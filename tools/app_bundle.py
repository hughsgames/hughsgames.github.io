#!/usr/bin/env python3
"""Makes the copy of Polis World that goes inside the iPhone app (RomanCityBuilder: Resources/PolisWorld2).

The app shows the game in a web view, served from a tiny web server inside the app at http://127.0.0.1:48371, so it
works with no internet. The only differences from the website: Three.js is a file next to the game instead of coming
from the CDN, and `app.js` marks the page as running inside the app.

    python3 tools/app_bundle.py <output folder>
"""
import os, re, shutil, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', 'polis-world')
CDN = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js'

def main(out):
    if os.path.exists(out):
        shutil.rmtree(out)
    os.makedirs(out)
    for name in sorted(os.listdir(SRC)):
        if not (name.endswith('.js') or name.endswith('.html')):
            continue
        with open(os.path.join(SRC, name), encoding='utf-8') as f:
            text = f.read()
        text = text.replace(CDN, './three.module.js')
        if name == 'index.html':
            text = text.replace('<script type="module" src="game.js"></script>', '<script>window.POLIS_APP = true;</script>\n<script type="module" src="game.js"></script>')
        with open(os.path.join(out, name), 'w', encoding='utf-8') as f:
            f.write(text)
    shutil.copy(os.path.join(HERE, 'three-0.160.0.module.min.js'), os.path.join(out, 'three.module.js'))
    left = [n for n in os.listdir(out) if CDN in open(os.path.join(out, n), encoding='utf-8', errors='ignore').read()]
    if left:
        sys.exit('still loading Three.js from the internet: ' + ', '.join(left))
    print('made', out, len(os.listdir(out)), 'files')

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', 'app-bundle'))
