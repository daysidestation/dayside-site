#!/usr/bin/env python3
"""Replace an illustration's embedded fonts with a Gabarito subset of the characters it uses.

Usage: python3 tools/illo/embed-font.py assets/areas/wellness.svg [more.svg ...]
Needs pyftsubset (fonttools) with brotli, e.g. `brew install fonttools`.

The subset is the variable font (weights 400-900), so one @font-face covers every weight.
Gabarito is wider than the Roboto Condensed these files used: check each label still fits.
"""
import base64, html, os, re, subprocess, sys, tempfile

FONT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../tokens/fonts/Gabarito-VariableFont_wght.ttf')
STACK = "Gabarito, 'Helvetica Neue', Arial, sans-serif"

def embed(svg_path):
    svg = open(svg_path, encoding='utf-8').read()
    runs = re.findall(r'<(?:text|tspan)\b[^>]*>([^<]*)', svg)
    chars = ''.join(sorted(set(html.unescape(''.join(runs))) - {'\n', '\r', '\t'})) or ' '
    with tempfile.TemporaryDirectory() as d:
        out = os.path.join(d, 'g.woff2')
        subprocess.run(['pyftsubset', FONT, f'--text={chars}', '--flavor=woff2', f'--output-file={out}',
                        '--layout-features=kern', '--desubroutinize'], check=True, stderr=subprocess.DEVNULL)
        b64 = base64.b64encode(open(out, 'rb').read()).decode()
    face = f"@font-face {{ font-family: 'Gabarito'; font-weight: 400 900; src: url(data:font/woff2;base64,{b64}) format('woff2'); }}"
    if re.search(r'<style>[\s\S]*?</style>', svg):
        svg = re.sub(r'<style>[\s\S]*?</style>', lambda m: f'<style>\n    {face}\n  </style>', svg, count=1)
    else:
        svg = re.sub(r'(<svg\b[^>]*>)', lambda m: m.group(1) + f'\n  <style>\n    {face}\n  </style>', svg, count=1)
    svg = re.sub(r'font-family="[^"]*"', f'font-family="{STACK}"', svg)
    svg = re.sub(r"font-family:\s*'Roboto Condensed'[^;\"]*", f'font-family: {STACK}', svg)
    svg = re.sub(r'<!-- Embedded Roboto Condensed[\s\S]*?-->',
                 '<!-- Embedded Gabarito subset (SIL Open Font License 1.1), made by tools/illo/embed-font.py. -->', svg)
    open(svg_path, 'w', encoding='utf-8').write(svg)
    print(f'{svg_path}: {len(chars)} glyphs, {len(b64) // 1024} KB font')

for p in sys.argv[1:]:
    embed(p)
