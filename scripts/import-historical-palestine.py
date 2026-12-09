#!/usr/bin/env python3
"""Import the Commons Mandatory Palestine locator as a label-free WebP.

Requires Python 3, Pillow and Inkscape. The only changed features are the
palette and omission of internal administrative lines. The outer contour,
rivers and coastlines are all from the credited map. The adapted image is
available under the same CC BY-SA 3.0 license, not under the game code license.
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory
from urllib.request import Request, urlopen

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
PAGE = 'https://commons.wikimedia.org/wiki/File:Mandatory_Palestine_location_map.svg'
URL = 'https://upload.wikimedia.org/wikipedia/commons/2/2a/Mandatory_Palestine_location_map.svg'
SHA = 'd8a77a4c71354d058e08c7d49759b9d4c427d1d34a51fd3e19b1a1e8f5be904b'
AUTHOR = 'NordNordWest, Nableezy'
LIC = 'https://creativecommons.org/licenses/by-sa/3.0/'
IMAGE = 'img/map-locator-ps-historical.webp'
SCOPE = 'فلسطين التاريخية (فترة الانتداب البريطاني، غرب نهر الأردن)'

def adapt(raw):
    assert sha256(raw).hexdigest()==SHA, 'Upstream source changed; verify and update its pin.'
    text=raw.decode('utf-8')
    assert not re.search(r'<(?:\w+:)?(?:image|text|script|foreignObject)\b',text)
    # Suppress the original hairline district borders, not the outer borders.
    text,count=re.subn(r'\bstroke:#646464;stroke-width:0\.85000002;',
        'stroke:none;stroke-width:0.85000002;',text)
    assert count==15
    # Original SVG uses this single fill for the entire historical territory.
    text=text.replace('fill:#fefee9','fill:#c23324').replace('fill:#e0e0e0','fill:#f0eee8')
    text=text.replace('#c6ecff','#c9e7f4').replace('stroke:#0978ab','stroke:#6595a9')
    text=text.replace('stroke:#646464','stroke:#758494')
    return text

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--svg',type=Path,help='local copy of the verified Wikimedia SVG')
    p.add_argument('--output-root',type=Path,default=ROOT)
    p.add_argument('--roster',type=Path,default=ROOT/'server'/'country-maps.json')
    args=p.parse_args()
    raw=args.svg.read_bytes() if args.svg else urlopen(Request(URL,headers={'User-Agent':'FloorGameMapImport/1.0 (public-domain and CC map attribution; https://github.com/hussam992/floor)'}),timeout=25).read()
    derivative=adapt(raw)
    out=args.output_root / 'public' / IMAGE
    out.parent.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory() as on_disk:
        svg=Path(on_disk)/'adapted.svg'
        png=Path(on_disk)/'adapted.png'
        svg.write_text(derivative,encoding='utf-8')
        subprocess.run(['inkscape',str(svg),'--export-type=png',f'--export-filename={png}','--export-height=672'],
                       check=True,capture_output=True)
        with Image.open(png) as read:
            assert read.size==(362,672), read.size
            read.convert('RGB').save(out,'WEBP',lossless=True,method=4)
    deck=json.loads(args.roster.read_text())
    card, = [c for c in deck['items'] if c['iso2']=='PS']
    assert card['region']=='arab' and card['a'][0]=='فلسطين'
    card.update(img=IMAGE,
        a=list(dict.fromkeys([*card['a'],'فلسطين التاريخية','Historical Palestine','Mandatory Palestine'])),
        credit=f'{SCOPE} · Wikimedia Commons: {AUTHOR} · CC BY-SA 3.0 · عُدّلت الألوان وأزيلت حدود التقسيمات الداخلية؛ الخريطة تاريخية وليست بيانًا لحدود حالية.',
        author=AUTHOR,source=PAGE,license='CC BY-SA 3.0',licenseUrl=LIC,sourceSha256=SHA,
        view='historical',scope=SCOPE)
    roster_output=args.output_root/'server'/'country-maps.json'
    roster_output.parent.mkdir(parents=True,exist_ok=True)
    roster_output.write_text(json.dumps(deck,ensure_ascii=False,indent=2)+'\n')
    print(out)

if __name__=='__main__':
    main()
