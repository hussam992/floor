"""Draw the game-only traffic cards and save their paired Arabic voice aliases (Pillow + Inkscape)."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import subprocess

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
RED, INK, BLUE, PAPER = '#ca2339', '#161c26', '#1767ba', '#fffefa'
SOURCE = 'https://unece.org/road-traffic-and-road-signs-and-signals-agreements-and-conventions'
LOCAL = 'https://istitlaa.ncc.gov.sa/ar/transportation/mot/saudihighwaycode/Documents/SHC%20602%20final.pdf'
CARDS = []

def path(d, fill=INK, stroke='none', width=0):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round"/>'

def line(d, color=INK, width=15):
    return path(d,'none',color,width)

def circle(x,y,r,color=INK,stroke='none',w=0):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{color}" stroke="{stroke}" stroke-width="{w}"/>'

def rect(x,y,w,h,color=INK,rx=0):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{color}"/>'

def label(text,color,size,y):
    bidi=' direction="rtl" unicode-bidi="embed"' if text=='قف' else ''
    return f'<text x="200" y="{y}" font-family="DejaVu Sans" font-weight="bold" font-size="{size}" fill="{color}" text-anchor="middle"{bidi}>{text}</text>'

def trans(mark,x,y,scale=1):
    return f'<g transform="translate({x} {y}) scale({scale})">{mark}</g>'

def warning(symbol):
    outer='M200 55L351 320Q359 335 342 337H58Q41 335 49 320Z'
    return path(outer,PAPER,RED,26)+symbol

def round_sign(symbol, color=PAPER, outline=RED):
    return circle(200,200,147,color,outline,23)+symbol

def square(symbol, color=BLUE):
    return rect(62,62,276,276,color,22)+rect(74,74,252,252,'none',17).replace('fill="none"','fill="none" stroke="#fff" stroke-width="4"')+symbol

def diamond(symbol):
    return path('M200 64L336 200 200 336 64 200Z','#ffe477','#303843',11)+symbol

def human(color=INK):
    return circle(0,-39,13,color)+line('M0 -21L-5 14 -29 51 M-5 14L18 53 M-2 -19L-24 2 M0 -20L24 -2',color,13)

def car(color=INK):
    return path('M-52 12V-3L-40-13 -28-38H29L43-13 52-3V14H-52Z',color)+rect(-46,8,15,14,color,4)+rect(30,8,15,14,color,4)+path('M-28-30H28L36-14H-37Z','#fffefa')+circle(-33,0,5,PAPER)+circle(33,0,5,PAPER)

def slash():
    return line('M99 301L300 101',RED,23)

def card(key,name,aliases,drawing,reference=SOURCE):
    CARDS.append((key,name,aliases,drawing,reference))

# Familiar signs first. Drawings are matched one by one; only the conventional
# stop word and speed digits are text. The original deck remains unchanged on disk.
octagon='M139 54H261L346 139V261L261 346H139L54 261V139Z'
card('stop','قف',['توقف','ستوب','علامة قف','إشارة قف'],
     path(octagon,RED)+path('M143 67H257L334 143V257L257 333H143L66 257V143Z','none','#fff',4)+label('قف','#fff',105,232),LOCAL)
card('hump','مطب',['مطبة','مطبات','مطب صناعي','مطب سرعة','مطب في الطريق'],
     warning(path('M103 297H124Q147 296 164 268Q183 236 200 236Q220 236 236 268Q253 296 275 297H298V305H103Z')))
round_arrows=''.join(f'<g transform="rotate({a} 200 200)">'+line('M118 214A85 85 0 0 1 173 120','#fff',16)+path('M152 104L191 114 170 145Z','#fff')+'</g>' for a in [0,120,240])
card('roundabout','دوار',['دوار مروري','ميدان','دوران مروري','راوند اباوت'],
     round_sign(round_arrows,BLUE,BLUE))
card('no-entry','ممنوع الدخول',['لا تدخل','لا دخول','دخول ممنوع','منع الدخول','ممنوع تدخل'],
     round_sign(rect(96,175,208,50,'#fff',9),RED,RED))
card('parking','مواقف',['موقف','مواقف سيارات','موقف سيارات','باركنج','باركينغ','باركينج'],
     square(path('M142 300V101H218Q266 101 266 155Q266 211 218 211H163V300Z','#fff')+path('M163 123H215Q241 123 241 155Q241 186 215 186H163Z',BLUE)))
card('no-parking','ممنوع الوقوف',['ممنوع الاصطفاف','لا تصطف','لا وقوف','منع الوقوف','وقوف ممنوع','ممنوع الركن'],
     round_sign(slash(),BLUE))
card('crosswalk','مشاة',['المشاة','ممر مشاة','معبر مشاة','عبور المشاة','معبر المشاة'],
     square(path('M200 97L302 280H98Z',PAPER)+trans(human(),201,204,0.82)+''.join(path(f'M{x} 275l11 0-5-19h-9z') for x in [130,154,179,204,229,254])))
card('school','مدرسة',['المدرسة','مدارس','أطفال','عبور أطفال','معبر مدرسة','طلاب'],
     warning(trans(human(),166,253,.71)+trans(human(),227,245,.91)+rect(154,240,15,24,INK,2)))
card('winding','متعرج',['متعرجة','تعرج','طريق متعرج','طريق متعرجة','منعطفات','طريق فيه منعطفات','منعطفات متتالية'],
     warning(line('M179 302C179 276 249 276 248 247C247 218 169 233 169 211C169 190 207 182 207 165',INK,19)+path('M184 184L206 151 230 184Z')))
card('falling-rocks','صخور',['الصخور','سقوط صخور','سقوط الصخور','صخور متساقطة','تساقط الصخور','تساقط صخور'],
     warning(path('M257 195L272 259 300 305H234L217 280 236 254 223 235Z')+path('M207 244L193 254 182 246 194 233ZM166 268L188 272 186 295 160 292 153 280ZM215 288L227 301 206 307 192 297Z')))
card('works','حفريات',['حفر','أعمال طريق','أعمال طرق','اشغال','أشغال طريق','أشغال طرق','عمالة بالطريق','صيانة الطريق'],
     warning(circle(184,202,15)+line('M183 226L174 263 151 297 M174 263L190 297 M183 225L201 240 223 237',INK,15)+line('M218 225L247 288',INK,8)+path('M231 278L247 274 257 296Q243 311 230 301Z')+path('M265 300L277 275 303 300Z')))
card('signal','إشارة ضوئية',['اشارة ضوئية','اشاره ضوئيه','ضوئية','إشارة مرور','إشارات مرور','إشارة ضوئيّة','إشارات ضوئية'],
     warning(rect(171,179,58,128,INK,13)+circle(200,204,13,'#ef454e')+circle(200,243,13,'#ffca43')+circle(200,282,13,'#31b476')))
card('slippery','انزلاق',['زلق','تزحلق','طريق زلق','طريق منزلق','طريق تزحلق','سطح زلق'],
     warning(trans(car(),200,231,.76)+line('M156 255Q135 273 153 282T148 301M227 255Q208 275 224 284T219 301',INK,9)))
card('tunnel','نفق',['النفق','أنفاق','دخول نفق','مدخل نفق'],
     warning(path('M125 299V260A75 75 0 0 1 275 260V299H250V261A50 50 0 0 0 150 261V299Z')+line('M200 265V277M200 290V301',INK,8)))
card('railway','قطار',['القطار','سكة','سكة حديد','عبور قطار','معبر قطار','سكة حديدية'],
     warning(rect(159,203,81,74,INK,12)+rect(169,215,61,30,PAPER,5)+circle(179,259,6,PAPER)+circle(221,259,6,PAPER)+line('M173 278L154 303M226 278L247 303M154 298H247',INK,10)))
cycle_icon=circle(143,234,34,'none','#fff',9)+circle(254,234,34,'none','#fff',9)+line('M143 233L167 177H217L254 233M167 177L202 232H143M202 232L225 155H245M157 168H176','#fff',9)
card('cycle-lane','دراجات',['دراجة','الدراجات','دراجات هوائية','مسار دراجات','مسار الدراجات','بسكليت','بسكليتات'],
     round_sign(cycle_icon,BLUE,BLUE))
card('camel','جمل',['جمال','إبل','ابل','ناقة','عبور جمال','عبور الإبل','معبر جمال'],
     warning(path('M114 253L129 245Q146 242 151 219Q158 193 177 209L190 228Q206 212 214 220L219 229Q232 221 236 196L243 166Q248 153 262 157L278 167 276 183 259 186 254 218Q248 243 232 255L226 299H214L216 265H174L163 299H151L153 258 137 253 120 262Z')))
card('hospital','مستشفى',['المستشفى','مستشفي','مستشفيات'],
     square(rect(178,106,44,188,'#fff',7)+rect(106,178,188,44,'#fff',7)))
card('fuel','بنزين',['وقود','محطة وقود','محطة بنزين','محطة بترول','بترول'],
     square(rect(123,107,110,172,'#fff',10)+rect(144,129,67,48,BLUE,4)+rect(104,276,150,17,'#fff',5)+line('M233 168C269 169 246 231 276 232Q292 231 292 209V158L276 139','#fff',14)))
u_turn=line('M251 278V182A52 52 0 0 0 148 182V240',INK,19)+path('M114 213L149 262 184 213Z')
card('no-u-turn','ممنوع الالتفاف',['ممنوع الدوران','ممنوع الالتفاف للخلف','ممنوع الرجوع للخلف','ممنوع يوترن','لا تلف للخلف','لا دوران للخلف'],
     round_sign(u_turn+slash()))
card('one-way','اتجاه واحد',['اتجاه واحد فقط','طريق اتجاه واحد','طريق باتجاه واحد','سير باتجاه واحد'],
     square(path('M105 181H212V145L291 200 212 255V219H105Z','#fff')))
card('give-way','أولوية',['اولويه','أعط الأفضلية','الأفضلية','افسح الطريق','إعطاء أولوية','أعط أولوية','أفسح المجال'],
     path('M60 83H340Q352 83 345 96L208 328Q200 342 192 328L55 96Q48 83 60 83Z',PAPER,RED,27),LOCAL)
card('no-passing','ممنوع التجاوز',['لا تتجاوز','لا تجاوز','منع التجاوز','ممنوع التخطي بين السيارات','تجاوز ممنوع'],
     round_sign(trans(car(RED),151,211,.77)+trans(car(),249,211,.77)))
card('narrow','تضييق',['يضيق','ضيق','طريق ضيق','طريق يضيق','تضيق الطريق','تضييق الطريق'],
     warning(line('M122 300V264Q162 237 161 202 M278 300V264Q238 237 239 202',INK,15)))
card('dead-end','مسدود',['طريق مسدود','طريق مغلق','غير نافذ','نهاية الطريق','طريق غير نافذ'],
     square(rect(114,118,172,47,RED,6)+rect(177,163,46,123,'#fff',2)))
truck=rect(102,170,113,64,INK,4)+path('M215 191H253L283 219V235H215Z')+circle(136,236,17)+circle(253,236,17)+path('M224 199H249L265 215H224Z',PAPER)
card('no-trucks','ممنوع الشاحنات',['ممنوع الشاحنة','منع الشاحنات','لا شاحنات','ممنوع مرور الشاحنات'],
     round_sign(truck))
card('speed-40','سرعة 40',['40','٤٠','أربعين','اربعين','أربعون','السرعة أربعين','حد السرعة ٤٠','سرعة أربعين'],
     round_sign(label('٤٠',INK,113,234)),LOCAL)

def generate(entry):
    key,name,aliases,drawing,reference=entry
    svg=f'''<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 400 400">
<rect width="400" height="400" fill="#eff3f8"/>{drawing}</svg>'''
    img=f'img/sign-simple-{key}.webp'
    with TemporaryDirectory() as tmp:
        src=Path(tmp)/'card.svg'; out=Path(tmp)/'card.png'; src.write_text(svg,encoding='utf8')
        subprocess.run(['inkscape',str(src),'--export-filename='+str(out)],check=True,capture_output=True)
        with Image.open(out) as image:
            image.convert('RGB').resize((500,500),Image.Resampling.LANCZOS).save(ROOT/'public'/img,'WEBP',quality=89,method=6)
    return dict(img=img,a=[name,*aliases],difficulty='easy',credit=f'{name} · رسم مبسّط أصلي للعبة، وليس نسخة للاستخدام على الطرق.',source=reference)

if __name__=='__main__':
    with ThreadPoolExecutor(max_workers=5) as pool:
        items=list(pool.map(generate,CARDS))
    (ROOT/'server/traffic-easy.json').write_text(json.dumps(dict(n='لوحات مرورية', e='🚸',items=items),ensure_ascii=False,indent=2)+'\n',encoding='utf8')
