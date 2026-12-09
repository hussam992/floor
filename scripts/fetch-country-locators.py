#!/usr/bin/env python3
"""Import online public-domain locator maps (not newly drawn silhouettes).

Requires Python 3, Pillow and Inkscape. Clone upstream at the pinned revision
or pass --upstream-dir to a checkout. The input deck is retained as the roster.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
from hashlib import sha256
import json
from math import ceil
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory
from xml.etree import ElementTree as ET

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
REPO = 'https://github.com/acidus99/Locator-Maps'
COMMIT = '5952b6564fae52cb225d216981e94a440dca7b32'
LICENSE = f'{REPO}/blob/{COMMIT}/README.md#licenses'
AUTHOR = 'acidus99'
NS = 'http://www.w3.org/2000/svg'
SIZE=560

# Only permitted drawable paths/circles/rectangles from the map are retained.
# Text, grids, other ancillary labels, and anything executable or linked cannot
# become part of a card. Color changes apply to presentational elements only.
PALETTE = {
    'sl': dict(fill='#f0eee8',stroke='#76889a',stroke_width='.76'),
    'sp': dict(fill='none',stroke='#f0eee8',stroke_width='.7'),
    'sb': dict(fill='none',stroke='#76889a',stroke_width='.83'),
    'sr': dict(fill='none',stroke='#c9e7f4',stroke_width='.7'),
    'sw': dict(fill='#c9e7f4',stroke='none'),
    'sh': dict(fill='#c23324',stroke='#8a241a',stroke_width='1.15',stroke_linejoin='round'),
    'si': dict(fill='none',stroke='#975449',stroke_width='.7'),
    'zh': dict(fill='#c23324',stroke='#8a241a',stroke_width='1.15',stroke_linejoin='round'),
    'zi': dict(fill='none',stroke='#975449',stroke_width='.7'),
    'zl': dict(fill='#f0eee8',stroke='#76889a',stroke_width='.76'),
    'zp': dict(fill='none',stroke='#f0eee8',stroke_width='.7'),
    'zb': dict(fill='none',stroke='#76889a',stroke_width='.83'),
    'zr': dict(fill='none',stroke='#c9e7f4',stroke_width='.7'),
    'zw': dict(fill='#c9e7f4',stroke='none'),
}
MAIN = {'sl','sp','sb','sr','sw','sh','si'}
ZOOM = {'zh','zi','zl','zp','zb','zr','zw'}
SHAPES = {'path','polygon','polyline','line','circle','ellipse','rect'}
GEOMETRY = {'d','points','x','y','width','height','x1','x2','y1','y2','cx','cy','r','rx','ry','transform'}
# Tiny countries benefit from the upstream regional zoom when available.
# Use a tighter context for naturally thin shapes. In the French source,
# measure the European portion to avoid shrinking it because of French Guiana.
FRAMING = {'CL':1.66,'CN':1.96,'ID':1.80,'JP':1.92,'KM':2.05,'NZ':1.95}
FOCAL = {'FR':(.36,.18,.65,.40)}
SMALL = {'AE','BH','BE','CH','DJ','DK','GB','GR','HR','IE','IS','JO','KM','KW','LB','NL','NO','PS','QA'}

def read_regions(svg):
    original=ET.fromstring(svg)
    assert original.attrib.get('width')=='1000' and original.attrib.get('height')=='1000'
    panel=next((e for e in original if e.tag.rpartition('}')[-1]=='rect'
        and e.attrib.get('fill')=='#70add3' and int(e.attrib.get('width','0'))>=280),None)
    has_zoom = panel is not None and any(e.attrib.get('class')=='zh' for e in original)
    return original,panel if has_zoom else None

def framed_svg(original,panel,use_zoom):
    if use_zoom:
        panelgeo={k:int(panel.attrib[k]) for k in ('x','y','width','height')}
        area=tuple(panelgeo[k] for k in ('x','y','width','height'))
    else:
        area=(0,0,1000,1000)
    root=ET.Element('svg',{'xmlns':NS})
    ET.SubElement(root,'rect',dict(x=str(area[0]),y=str(area[1]),width=str(area[2]),height=str(area[3]),fill='#c9e7f4' if use_zoom else '#fff'))
    if not use_zoom:
        ET.SubElement(root,'circle',dict(cx='500',cy='500',r='500',fill='#c9e7f4'))
    kinds=ZOOM if use_zoom else MAIN
    for elem in original:
        tag,cls=elem.tag.rpartition('}')[-1],elem.attrib.get('class','')
        if tag not in SHAPES or cls not in kinds:
            continue
        attrs={k:v for k,v in elem.attrib.items() if k in GEOMETRY}
        attrs.update({k.replace('_','-'):v for k,v in PALETTE[cls].items()})
        ET.SubElement(root,tag,attrs)
    return root,area

def export(root,area,filename,n):
    clean=deepcopy(root)
    clean.attrib.update(viewBox=' '.join(map(str,area)),height=str(n),width=str(n))
    svg=filename.with_suffix('.svg')
    ET.ElementTree(clean).write(svg,encoding='utf-8',xml_declaration=True)
    subprocess.run(['inkscape',str(svg),'--export-type=png',
        f'--export-filename={filename}'],check=True,capture_output=True,timeout=15)
    return Image.open(filename).convert('RGB')

def focus(im, window=None):
    # Exact saturated target color, which appears only in the target area's fill.
    r,g,b = im.split()
    from PIL import ImageChops
    mark=ImageChops.multiply(r.point(lambda x:255 if x>=180 else 0),
        ImageChops.multiply(g.point(lambda x:255 if x<=68 else 0),b.point(lambda x:255 if x<=56 else 0)))
    if window:
        x1,y1,x2,y2=(round(x*SIZE) for x in window)
        mark=mark.crop((x1,y1,x2,y2))
        box=mark.getbbox()
        return ((box[0]+x1,box[1]+y1,box[2]+x1,box[3]+y1) if box else None,mark.histogram()[255])
    return mark.getbbox(),mark.histogram()[255]

def frame(area, bounds, is_zoom, code):
    ax,ay,w,_=area
    left,top,right,bottom=bounds
    pixels=max(right-left,bottom-top)
    scale=w/SIZE
    # Keep context but ensure the highlighted country is comfortably visible.
    fill=FRAMING.get(code, 2.35 if is_zoom else 2.44)
    size=min(w,max(ceil(pixels*scale*fill),72 if is_zoom else 112))
    centerx=ax+(left+right)*scale/2
    centery=ay+(top+bottom)*scale/2
    x=max(ax,min(round(centerx-size/2),ax+w-size))
    y=max(ay,min(round(centery-size/2),ay+w-size))
    return (x,y,size,size)

def convert(source,out,code):
    svg=source.read_bytes()
    assert b'PUBLIC DOMAIN' in svg.upper(), f'{code}: original license notice missing'
    original,panel=read_regions(svg)
    with TemporaryDirectory() as folder:
        png=Path(folder)/'render.png'
        use_zoom=code in SMALL and panel is not None
        root,area=framed_svg(original,panel,use_zoom)
        im=export(root,area,png,SIZE)
        bounds,mark=focus(im, FOCAL.get(code))
        if use_zoom and (bounds is None or mark<13):
            root,area=framed_svg(original,None,False)
            use_zoom=False
            im=export(root,area,png,SIZE)
            bounds,mark=focus(im, FOCAL.get(code))
        assert bounds and mark>=5,f'{code}: no visible highlighted region'
        selected=frame(area,bounds,use_zoom,code)
        pic=export(root,selected,png,SIZE)
        new_bounds,new_mark=focus(pic)
        assert new_bounds and new_mark>=max(25,mark//2),f'{code}: highlight lost during crop'
        pic.save(out,'WEBP',lossless=True,method=4)
        return sha256(svg).hexdigest(), 'regional' if use_zoom else 'contextual', new_mark

def work(upstream,out,card):
    code=card['iso2']
    low=code.lower()
    source=upstream/'svgs'/f'{low}.svg'
    pic=f'map-locator-{low}.webp'
    assert source.is_file(),code
    digest,style,pixels=convert(source,out/pic,code)
    label=card['a'][0]
    metadata={k:v for k,v in card.items() if k in ('a','region','iso2','difficulty')}
    return dict(img=f'img/{pic}',**metadata,
        credit=f'{label} · Locator Maps (acidus99) · نطاق عام؛ قُرّبت الخريطة وعُدّلت الألوان وأزيلت التسميات.',
        author=AUTHOR,source=f'{REPO}/blob/{COMMIT}/svgs/{low}.svg',license='Public domain',
        licenseUrl=LICENSE,sourceSha256=digest,view=style), pixels

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--upstream-dir',type=Path)
    p.add_argument('--output-root',type=Path,default=ROOT)
    p.add_argument('--roster',type=Path,default=ROOT/'server'/'country-maps.json')
    p.add_argument('--workers',type=int,default=6)
    args=p.parse_args()
    deck=json.loads(args.roster.read_text())
    with TemporaryDirectory() as tmp:
        upstream=args.upstream_dir
        if upstream is None:
            upstream=Path(tmp)/'Locator-Maps'
            subprocess.run(['git','clone','--quiet','--filter=blob:none',REPO+'.git',str(upstream)],check=True)
            subprocess.run(['git','-C',str(upstream),'checkout','--quiet','--detach',COMMIT],check=True)
        actual=subprocess.check_output(['git','-C',str(upstream),'rev-parse','HEAD'],text=True).strip()
        assert actual==COMMIT, f'Locator Maps checkout must be pinned to {COMMIT}'
        upstream_credit=(upstream/'README.md').read_text()
        cards=deck['items']
        for c in cards:
            assert re.search(r'<tr><td>'+c['iso2']+r'</td>[^\n]+<td>Public Domain</td></tr>',upstream_credit),c['iso2']
        out=args.output_root/'public'/'img'
        out.mkdir(parents=True,exist_ok=True)
        (args.output_root/'server').mkdir(parents=True,exist_ok=True)
        with ThreadPoolExecutor(max_workers=args.workers) as executor:
            results=list(executor.map(lambda card:work(upstream,out,card),cards))
        assert len(results)==70
        deck['items']=[card for card,_ in results]
        deck['sourceNotes']=('صور خرائط موقع من مجموعة Locator Maps المنشورة، ضمن النطاق العام. استُخدم تقريب للبلد والسواحل والبلدان المجاورة، '
            'مع إبراز البلد وإزالة التسميات. الخرائط للتعرّف على الموقع؛ لا تشمل كل الأقاليم البعيدة ولا تعبّر عن موقف من الحدود.')
        (args.output_root/'server'/'country-maps.json').write_text(json.dumps(deck,ensure_ascii=False,indent=2)+'\n')
        print(f"Imported {len(results)} locator maps; {sum(card['view']=='regional' for card,_ in results)} regional insets.")
        print('Least target pixels:',sorted((px,card['iso2']) for card,px in results)[:10])

if __name__=='__main__':
    main()
