#!/usr/bin/env python3
"""Render the playable country silhouettes from pinned Natural Earth GeoJSON.

Requires Python 3 and Pillow. May download the source when --geojson is omitted.
Run: python scripts/draw-country-maps.py [--geojson /path/to/download.geojson]
GeoJSON is Natural Earth Admin 0 Countries 1:50m v5.1.2, public domain.
"""
import argparse
from hashlib import sha256
import json
from math import cos, radians
from pathlib import Path
from urllib.request import urlopen

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SOURCE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_50m_admin_0_countries.geojson'
SOURCE_PAGE = 'https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/'
LICENSE = 'https://www.naturalearthdata.com/about/terms-of-use/'
SHA = '3e458fc036ad0a66411f2c1e6cac49c5d7bfb81cb1123bc513b22511a2b7fdeb'

# Code and answer aliases; display ordering is deliberately Arab, Europe, world.
ROSTERS = [
    ('arab', [
        ('SAU', 'السعودية', 'المملكة العربية السعودية', 'Saudi Arabia'),
        ('EGY', 'مصر', 'جمهورية مصر العربية', 'Egypt'),
        ('ARE', 'الإمارات', 'الإمارات العربية المتحدة', 'دولة الإمارات', 'UAE', 'United Arab Emirates'),
        ('QAT', 'قطر', 'دولة قطر', 'Qatar'),
        ('KWT', 'الكويت', 'دولة الكويت', 'Kuwait'),
        ('BHR', 'البحرين', 'مملكة البحرين', 'Bahrain'),
        ('OMN', 'عُمان', 'سلطنة عمان', 'Oman'),
        ('YEM', 'اليمن', 'الجمهورية اليمنية', 'Yemen'),
        ('IRQ', 'العراق', 'جمهورية العراق', 'Iraq'),
        ('JOR', 'الأردن', 'المملكة الأردنية الهاشمية', 'Jordan'),
        ('PSX', 'فلسطين', 'دولة فلسطين', 'Palestine'),
        ('LBN', 'لبنان', 'الجمهورية اللبنانية', 'Lebanon'),
        ('SYR', 'سوريا', 'سورية', 'الجمهورية العربية السورية', 'Syria'),
        ('MAR', 'المغرب', 'المملكة المغربية', 'Morocco'),
        ('DZA', 'الجزائر', 'الجمهورية الجزائرية', 'Algeria'),
        ('TUN', 'تونس', 'الجمهورية التونسية', 'Tunisia'),
        ('LBY', 'ليبيا', 'Lybia', 'Libya'),
        ('SDN', 'السودان', 'جمهورية السودان', 'Sudan'),
        ('MRT', 'موريتانيا', 'مورطانيا', 'الجمهورية الإسلامية الموريتانية', 'Mauritania'),
        ('SOM', 'الصومال', 'جمهورية الصومال', 'Somalia'),
        ('DJI', 'جيبوتي', 'جيبوتى', 'Djibouti'),
        ('COM', 'جزر القمر', 'اتحاد جزر القمر', 'كوموروس', 'Comoros'),
    ]),
    ('europe', [
        ('FRA', 'فرنسا', 'France'),
        ('ITA', 'إيطاليا', 'ايطاليا', 'Italy'),
        ('ESP', 'إسبانيا', 'أسبانيا', 'اسبانيا', 'Spain'),
        ('GBR', 'المملكة المتحدة', 'بريطانيا', 'بريطانيا العظمى', 'المملكة المتحدة البريطانية', 'UK', 'United Kingdom'),
        ('DEU', 'ألمانيا', 'Germany'),
        ('GRC', 'اليونان', 'Greece'),
        ('PRT', 'البرتغال', 'البرتوغال', 'Portugal'),
        ('NLD', 'هولندا', 'نيذرلاند', 'نيدرلاند', 'Netherlands', 'Holland'),
        ('BEL', 'بلجيكا', 'Belgium'),
        ('CHE', 'سويسرا', 'سويسره', 'Switzerland'),
        ('AUT', 'النمسا', 'اوستريا', 'Austria'),
        ('POL', 'بولندا', 'بولونيا', 'Poland'),
        ('SWE', 'السويد', 'Sweden'),
        ('NOR', 'النرويج', 'نوروي', 'Norway'),
        ('FIN', 'فنلندا', 'فنلاندا', 'Finland'),
        ('DNK', 'الدنمارك', 'دانمارك', 'Denmark'),
        ('IRL', 'أيرلندا', 'إيرلندا', 'ايرلندة', 'Ireland'),
        ('ISL', 'آيسلندا', 'أيسلندا', 'ايسلاندا', 'Iceland'),
        ('CZE', 'التشيك', 'تشيكيا', 'جمهورية التشيك', 'Czechia', 'Czech Republic'),
        ('ROU', 'رومانيا', 'Romania'),
        ('UKR', 'أوكرانيا', 'اوكرانيا', 'Ukraine'),
        ('HRV', 'كرواتيا', 'Croatia'),
        ('SRB', 'صربيا', 'Serbia'),
        ('RUS', 'روسيا', 'روسيا الاتحادية', 'Russia'),
    ]),
    ('world', [
        ('USA', 'الولايات المتحدة', 'أمريكا', 'الولايات المتحدة الأمريكية', 'USA', 'United States', 'United States of America'),
        ('CAN', 'كندا', 'Canada'),
        ('BRA', 'البرازيل', 'Brazil'),
        ('ARG', 'الأرجنتين', 'الارجنتينا', 'Argentina'),
        ('CHL', 'تشيلي', 'شيلي', 'Chile'),
        ('MEX', 'المكسيك', 'مكسيكو', 'Mexico'),
        ('COL', 'كولومبيا', 'Colombia'),
        ('PER', 'بيرو', 'Peru'),
        ('AUS', 'أستراليا', 'اوستراليا', 'استراليا', 'Australia'),
        ('NZL', 'نيوزيلندا', 'نيو زيلندا', 'نيوزلندا', 'New Zealand'),
        ('JPN', 'اليابان', 'Japan'),
        ('CHN', 'الصين', 'جمهورية الصين الشعبية', 'China'),
        ('IND', 'الهند', 'India'),
        ('PAK', 'باكستان', 'Pakistan'),
        ('BGD', 'بنغلاديش', 'بنجلاديش', 'بنغلا ديش', 'بنجلا ديش', 'Bangladesh'),
        ('ZAF', 'جنوب أفريقيا', 'جنوب إفريقيا', 'جمهورية جنوب أفريقيا', 'South Africa'),
        ('KEN', 'كينيا', 'Kenya'),
        ('ETH', 'إثيوبيا', 'اثيوبيا', 'إثيوبية', 'الحبشة', 'Ethiopia'),
        ('NGA', 'نيجيريا', 'Nigeria'),
        ('TUR', 'تركيا', 'توركيا', 'Turkey', 'Türkiye'),
        ('IRN', 'إيران', 'جمهورية إيران الإسلامية', 'Iran'),
        ('IDN', 'إندونيسيا', 'اندونيسيا', 'إندنوسيا', 'Indonesia'),
        ('KOR', 'كوريا الجنوبية', 'كوريا جنوبية', 'جمهورية كوريا', 'South Korea', 'Republic of Korea'),
        ('THA', 'تايلاند', 'تايلند', 'Thailand'),
    ]),
]
# Focus on the nationally recognizable mainland/nearby islands for these.
FOCUS = {'FRA':(-8,40,12,53),'NOR':(0,56,33,73),'PRT':(-11,36,2,43),
         'ESP':(-11,34,6,45),'CHL':(-81,-58,-63,-17),'NZL':(163,-49,183,-33),
         'NLD':(2,49,9,55),'ZAF':(15,-37,34,-21)}
COAST_SOURCE_NOTE = ('محاكاة مبسطة من بيانات Natural Earth 5.1.2 للتعرّف على الشكل فقط، '
                     'لا تمثّل موقفًا من الحدود. تُعرض بعض المناطق البعيدة خارج الإطار أو في مربعات جانبية.')
DIFFICULT = {'QAT','BHR','COM','DJI','MRT','LBN','KWT','CZE','SRB','HRV','BGD','KEN','ETH','NGA'}

def bbox(polygon):
    ring = polygon[0]
    xs, ys = zip(*[(x, y) for x,y,*_ in ring])
    return min(xs), min(ys), max(xs), max(ys)

def center(polygon):
    a,b,c,d = bbox(polygon)
    return ((a+c)/2,(b+d)/2)

def inside(polygon, ext):
    x, y = center(polygon)
    a,b,c,d = ext
    return a <= x <= c and b <= y <= d

def wrap(polygons, target):
    def adjust(x):
        return x+360 if target=='east' and x<0 else x-360 if target=='west' and x>0 else x
    return [[[(adjust(x),y) for x,y,*_ in ring] for ring in polygon] for polygon in polygons]

SZ = 432
DPR = 3
BG = (246,249,253)
LAND = (62,113,184)
EDGE = (34,72,130)
HALO = (224,234,247)

def paint(img, polys, target, edge):
    if not polys:
        return
    x0,y0,x1,y1 = target
    a,b,c,d = list(zip(*(bbox(p) for p in polys)))
    x_min,y_min,x_max,y_max = min(a),min(b),max(c),max(d)
    stretch = max(.31, cos(radians((y_max+y_min)/2)))
    dx,dy = (x_max-x_min)*stretch, y_max-y_min
    fit = min((x1-x0)/max(dx,1e-6), (y1-y0)/max(dy,1e-6))
    mx,my = (x_min+x_max)/2,(y_min+y_max)/2
    tx,ty = (x0+x1)/2,(y0+y1)/2
    def point(coord):
        x,y,*_ = coord
        return (round((tx+fit*(x-mx)*stretch)*DPR),round((ty-fit*(y-my))*DPR))
    # Fill each component independently so polygon holes cannot wipe another island.
    mask = Image.new('L', img.size)
    draw = ImageDraw.Draw(mask)
    for polygon in polys:
        exterior,*holes = polygon
        draw.polygon(list(map(point,exterior)), fill=255)
        for ring in holes:
            draw.polygon(list(map(point,ring)), fill=0)
    img.paste(HALO,(0,0),mask.filter(ImageFilter.MaxFilter(edge*2+5)))
    img.paste(EDGE,(0,0),mask.filter(ImageFilter.MaxFilter(edge*2+1)))
    img.paste(LAND,(0,0),mask)

def render(code, polys, output):
    if code in {'RUS','NZL'}:
        polys = wrap(polys,'east')
    img = Image.new('RGB',(DPR*SZ,DPR*SZ),BG)
    if code == 'USA':
        def box(coords):
            return tuple(x*DPR for x in coords)
        paint(img,[p for p in polys if inside(p,(-131,22,-64,52))],(35,36,397,309),4)
        for coords,group in [
            ((40,322,161,403),[p for p in wrap(polys,'west') if inside(p,(-192,49,-129,73))]),
            ((172,322,257,403),[p for p in polys if inside(p,(-162,17,-153,24))]),
        ]:
            ImageDraw.Draw(img).rounded_rectangle(box(coords), radius=8*DPR, fill='#edf3fa', outline='#dce7f4',width=2*DPR)
            a,b,c,d = coords
            paint(img,group,(a+8,b+8,c-8,d-8),3)
    else:
        if code in FOCUS:
            polys = [p for p in polys if inside(p,FOCUS[code])]
        assert polys, code
        paint(img,polys,(46,46,386,386),4)
    img.resize((SZ,SZ), Image.Resampling.LANCZOS).save(output, 'WEBP', quality=88, method=6)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--geojson', type=Path)
    parser.add_argument('--metadata-only', action='store_true',help='write deck metadata without rendering images')
    args=parser.parse_args()
    raw = args.geojson.read_bytes() if args.geojson else urlopen(SOURCE,timeout=45).read()
    assert sha256(raw).hexdigest()==SHA, 'Unexpected Natural Earth source checksum'
    features, codes = {}, {}
    for feature in json.loads(raw)['features']:
        geometry = feature['geometry']
        if geometry['type'] in ('Polygon','MultiPolygon'):
            polys = geometry['coordinates']
            attributes = feature['properties']
            code = attributes['ADM0_A3']
            features[code] = [polys] if geometry['type']=='Polygon' else polys
            iso = attributes['ISO_A2']
            codes[code] = iso if len(iso)==2 else attributes['ISO_A2_EH']
    # The source splits several outlines it depicts as separately administered.
    # Include both source polygons for Somalia without drawing an internal boundary.
    features['SOM'] += features['SOL']
    out = ROOT/'public'/'img'
    items = []
    for region, roster in ROSTERS:
        for code,*aliases in roster:
            slug = 'pse' if code=='PSX' else code.lower()
            name = f'map-country-{slug}.webp'
            assert codes[code].isalpha() and len(codes[code])==2, code
            if not args.metadata_only:
                render(code,features[code],out/name)
            items.append(dict(img=f'img/{name}',a=aliases,region=region,iso2=codes[code],
                difficulty='normal' if code in DIFFICULT else 'easy',
                credit=f'{aliases[0]} · Natural Earth، نطاق عام؛ رسم مبسّط للتعرّف على الشكل لا لبيان الحدود.',
                source=SOURCE_PAGE,license='Public domain',licenseUrl=LICENSE))
    assert len(items)==70
    (ROOT/'server'/'country-maps.json').write_text(json.dumps({
        'n':'خرائط البلدان','e':'🗺️',
        'sourceNotes': COAST_SOURCE_NOTE,
        'items':items
    },ensure_ascii=False,indent=2)+'\n')

if __name__ == '__main__':
    main()
