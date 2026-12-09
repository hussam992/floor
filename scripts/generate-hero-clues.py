"""Rebuild the original clue icons in public/img (requires Inkscape and Pillow)."""
import concurrent.futures
from pathlib import Path
import subprocess
import tempfile
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]

# Original pictograms: objects and visual clues, not official costumes, logos or stills.
# Coordinates use a common 256x256 canvas with intentionally generous padding.
CARDS = {
'tekken-jin': ('4a102d','f86560','fff2d7','''<path fill="#d0325e" d="M47 140V93q0-14 14-14l14 8V68q0-12 13-12t13 12v8q16-8 27 0 17 22 9 53l-14 32-2 29H61l-1-23z"/><path fill="#ed687f" d="m62 121 28-13 40 8-6 35-53 7z"/><path fill="#e4ecff" d="M62 170h59v22H62z"/><path fill="#f5ede9" stroke="none" d="m173 45-25 74 28-9-13 79 47-104-30 13 17-48z"/><path fill="none" d="M88 114v18m16-23v18m17-15v18"/>'''),
'tekken-king': ('3f260d','d3972b','fff2d1','''<path fill="#efac38" d="M56 99C39 63 70 41 91 59q37-16 74 0c23-16 49 5 36 39q22 27 5 69l-28 35q-48 24-100-1l-28-35q-17-37 6-67z"/><path fill="#fbdb8c" d="M70 153q22-28 58 1 35-29 58-1l-9 32q-48 34-97 0z"/><path fill="#452b22" d="m74 108 38 15-23 11zm108 0-38 15 23 11zm-67 44h26l-13 13z"/><path fill="none" d="M94 178q18 10 34-5 16 15 34 5"/><g fill="#784421" stroke="none"><circle cx="81" cy="84" r="8"/><circle cx="176" cy="84" r="8"/><circle cx="101" cy="94" r="6"/><circle cx="155" cy="94" r="6"/><circle cx="68" cy="141" r="6"/><circle cx="190" cy="141" r="6"/></g>'''),
'tekken-kazuya': ('251440','9955bd','f3dafa','''<path fill="#a35ce2" d="M113 82q-44-2-76-30 8 59 35 83-13-4-23-14 22 58 59 52zm30 0q44-2 76-30-8 59-35 83 13-4 23-14-22 58-59 52z"/><path fill="#302145" d="M86 163l42 48 42-48-19-21h-46z"/><path fill="#f05c6d" d="M104 131q24-21 48 0-24 16-48 0z"/><path fill="#fff3dc" d="m158 52-18 39 17-6-14 31 36-46-20 5 12-24z"/>'''),
'tekken-heihachi': ('2b3649','8999ae','fcfbf4','''<path fill="#edf4ff" d="M105 108C59 112 43 89 43 53l20 20-3-31 22 38 21 4zm46 0c46 4 62-19 62-55l-20 20 3-31-22 38-21 4z"/><path fill="#495e72" d="M60 205l10-61 25-16 33 31 33-31 25 16 10 61z"/><path fill="#91a7b5" d="m95 128 33 31 33-31 14 17-38 47h-18l-38-47z"/><path fill="#edf4ff" d="M82 106l26 13-30 5zm92 0-26 13 30 5z"/>'''),
'mortal-scorpion': ('4a1d18','e88f40','fff1bb','''<path fill="#e05d31" d="M112 44q10 59-30 91l2-41q-49 39-35 79 16 40 66 36c58-5 89-35 68-86l-12 23q-6-28-23-44l-4 24q-25-30-32-82z"/><path fill="#ffd773" d="M103 135q16 21 26 11-8 25 9 28-5 31-35 23-32-12 0-62z"/><path fill="none" stroke="#f7d666" stroke-width="8" d="M173 184q46-8 36-43-4-16-19-12l4-18 25 4m-10-6 9-12 8 20"/>'''),
'mortal-subzero': ('142d64','4f9cc5','f0fcff','''<path fill="#7befff" d="m60 193-15-55 29-21 20 30 24-84 23-20 17 31 4 45 22-20 25 27-11 67z"/><path fill="#3ab8db" d="m60 193-15-55 49 9 24-84 19 94 21-83 4 45 22-20 25 27-52 67z"/><path fill="none" stroke="#fff" stroke-width="4" d="m180 48 29 29m-29 0 29-29m-15-7v43m-21-22h43"/>'''),
'mortal-raiden': ('142341','5a9ad1','fff8cd','''<path fill="#f4dc9d" d="M35 111l93-67 93 67q-92 26-186 0z"/><path fill="none" stroke="#ad7c45" stroke-width="4" d="m128 50-42 69m42-69 42 69m-57-55-52 52m82-52 52 52"/><path fill="#eff7ff" d="m108 125-38 13-15 62h146l-15-62-38-13-20 17z"/><path fill="#4897f7" stroke="none" d="m152 121-35 42 26-4-13 43 61-64-35 6 19-35z"/>'''),
'mortal-kitana': ('20265c','6676d5','f4edff','''<path fill="#a2c7f4" d="M105 179 33 130q9-53 65-74l32 31z"/><path fill="#5d8ce5" d="M153 180 127 88l33-31q54 16 65 72z"/><path fill="none" stroke-width="4" d="m110 170-62-68m62 68L69 77m41 93L95 60m54 111 13-110m-13 110 37-96m-37 96 64-71"/><circle fill="#eef0ff" cx="107" cy="179" r="7"/><circle fill="#eef0ff" cx="153" cy="179" r="7"/>'''),
'marvel-spiderman': ('481925','e85061','fbf3ef','''<g fill="none" stroke="#ffeaf0" stroke-width="3"><path d="M128 35v186M35 128h186M64 64l129 129m0-129L64 193"/><path d="m128 50 55 23 23 55-23 55-55 23-55-23-23-55 23-55zm0 26 37 15 15 37-15 37-37 15-37-15-15-37 15-37z"/></g><g stroke="#ff8392" stroke-width="5" fill="#2a182c"><path d="m112 106-22-21-10 23m32 14-28-10-13 23m43-4-28 17-7 21m42-28-22 23-1 22m46-80 22-21 10 23m-32 14 28-10 13 23m-43-4 28 17 7 21m-42-28 22 23 1 22"/><ellipse cx="128" cy="127" rx="17" ry="27"/><circle cx="128" cy="102" r="10"/></g>'''),
'marvel-ironman': ('4d2023','ca644b','fff7df','''<path fill="#a7323a" d="M60 72l27-17h82l27 17 10 52-23 54-45 26-20 0-45-26-23-54z"/><path fill="#f6bc62" d="m83 76 43 6 47-6 12 42-15 44-42 26-42-26-15-44z"/><circle fill="#36658a" cx="128" cy="131" r="38"/><circle fill="#96edff" stroke="#fff" stroke-width="6" cx="128" cy="131" r="25"/><path fill="#fff" stroke="none" d="m128 109 19 13-7 21h-24l-7-21z"/>'''),
'marvel-hulk': ('234837','7aa849','f5ffe5','''<path fill="#77854c" d="m60 183 40-82 67 2 40 81-56 21L60 183z"/><path fill="#8160ab" d="m75 163 39-13 27 14 39-12 31 23-25 22-30-7-30 11-37-9z"/><path fill="#8ddd58" d="M71 77q-2-15 13-17l15 6q11-14 28-7 15-9 29 3 20-10 29 9l13 39q0 15-22 27l-21 12-7 18-54-6 1-22-19-16q-14-18-5-46z"/><path fill="none" stroke="#deffa8" d="m98 71 9 31m20-36 6 35m24-31 7 29m-69 20 28 5 19-15"/>'''),
'marvel-thor': ('3c2843','9a78a1','fff9e3','''<path fill="#9baab9" d="M64 77l36-18h86l15 17v45l-21 22h-83l-33-20z"/><path fill="#d1e3ea" d="m64 77 36 13h101V76l-15-17h-86z"/><path fill="#9b6949" d="m123 142 23 0-8 63-20 0z"/><path fill="#fff0b3" d="m49 43-14 49 16-3-10 34 29-49-17 5 9-37zm161 80-14 41 14-3-4 33 26-49-16 6 7-28z"/>'''),
'dc-batman': ('1c2540','52647f','fff5d4','''<circle fill="#f6d68e" stroke="#fff6d1" stroke-width="4" cx="137" cy="116" r="64"/><path fill="#212c43" d="M37 147q16-24 68-22l12-21 12 14 14-13 12 21q42-4 65 22-34-9-49 14-21-3-43 25-18-28-41-25-16-23-50-15z"/><path fill="#8d9bb0" stroke="none" d="M49 211v-34h14v-21h11v42h14v-15h15v16h17v13zm119 0v-23h14v-14h20v13h13v24z"/>'''),
'dc-superman': ('153d7a','649ee5','fff0c6','''<path fill="#cf4561" d="M86 72q43 22 81 0l41 108q-36-12-52 18-34-12-69 0-24-11-43-1l42-125z"/><path fill="#72b4f2" d="m79 69 47-27 49 25-23 41-49 1z"/><path fill="#ffcf5e" d="m106 93 22-12 22 12-22 25z"/><path fill="none" stroke="#fff" d="M41 83l20-22m-24 55 25-27m126-17 22-26m-9 55 21-24"/>'''),
'dc-wonderwoman': ('4e224d','c3758d','fff1a8','''<path fill="none" stroke="#ffce63" stroke-width="9" d="M139 87q83 29 63 85-22 44-95 24-63-18-36-48 36-32 102 8m-75 47-49-2"/><path fill="#f3b84e" d="M52 93l-4-32 45 15 34-29 33 28 43-14-6 32-70 15z"/><path fill="#bc4e65" d="m128 67 5 9 11 1-8 7 2 10-10-5-10 5 3-10-8-7 11-1z"/>'''),
'dc-flash': ('541b2d','ea6a54','fff1a5','''<path fill="none" stroke="#ffb386" stroke-width="8" d="M44 116h60M27 143h69m-53 27h35m81-75h50m-32 89h42"/><path fill="#ffcf54" d="m138 42-57 81 44-5-30 85 91-114-49 8 27-55z"/><path fill="#fff1ac" stroke="none" d="m144 58-40 55 26-4 21-11-10 1 17-42z"/>'''),
}

def render(card):
    name, (dark, accent, ink, drawing) = card
    series = {'tekken':'تيكين', 'mortal':'مورتال كومبات', 'marvel':'مارفل', 'dc':'DC'}[name.split('-')[0]]
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 256 256">
<defs><radialGradient id="g"><stop stop-color="#{accent}"/><stop offset="1" stop-color="#{dark}"/></radialGradient></defs>
<rect width="256" height="256" fill="url(#g)"/>
<circle cx="128" cy="128" r="95" fill="#ffffff" opacity=".06"/>
<circle cx="128" cy="128" r="106" fill="none" stroke="#ffffff" opacity=".16"/>
<path d="M15 33V15H33m190 0h18v18m0 190v18h-18m-190 0H15v-18" fill="none" stroke="#ffffff" opacity=".24"/>
<g stroke="#{ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">{drawing}</g>
<rect x="65" y="225" width="126" height="22" rx="11" fill="#{dark}" opacity=".94"/>
<text x="128" y="240" text-anchor="middle" font-family="DejaVu Sans,sans-serif" font-size="11" font-weight="bold" fill="#ffffff">{series}</text></svg>'''
    with tempfile.TemporaryDirectory() as folder:
        src = Path(folder) / 'clue.svg'
        png = Path(folder) / 'clue.png'
        src.write_text(svg, encoding='utf-8')
        subprocess.run(['inkscape',str(src),'--export-filename='+str(png)],check=True,capture_output=True)
        with Image.open(png) as image:
            image.convert('RGB').save(ROOT/'public/img'/f'hero-{name}.webp','WEBP',quality=85,method=6)

if __name__ == '__main__':
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(render, CARDS.items()))
