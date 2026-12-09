"""Draw 20 original instrument illustrations; requires Inkscape and Pillow.

Run from any directory: python scripts/draw-easy-instruments.py
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'public'/'img'

def path(d, f='none', s='#263447', w=3):
    return f'<path d="{d}" fill="{f}" stroke="{s}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>'
def line(x,y,u,v,s='#263447',w=3):return path(f'M{x},{y} {u},{v}',s=s,w=w)
def rect(x,y,w,h,f,s='#263447',r=3,sw=3):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{f}" stroke="{s}" stroke-width="{sw}"/>'
def oval(x,y,a,b,f,s='#263447',w=3):
    return f'<ellipse cx="{x}" cy="{y}" rx="{a}" ry="{b}" fill="{f}" stroke="{s}" stroke-width="{w}"/>'
def group(s, at):return f'<g transform="{at}">{s}</g>'
def angle(s,d):return group(s,f'rotate({d} 160 160)')
def strings(x,n,y,z,w=1.1,c='#e7d6ad',sp=3.4):return ''.join(line(x+i*sp,y,x+i*sp,z,c,w) for i in range(n))

wood='#d88736';dark='#713c25';gold='#ecb64f';cream='#fff3ce';silver='#baccd8';light='#edf5fa'
ink='#263447';metal='#9baeba';accent='#dd4b55'
shadow=lambda x=160,y=274,a=102,b=10:oval(x,y,a,b,'#e4eaf0','none')
neck=lambda y=94: rect(148,y,23,101,dark)+rect(147,y-16,25,29,'#d39455')
rosette=lambda x,y,r:oval(x,y,r,r,'#713c25',cream,2)+oval(x,y,r-4,r-4,'#3a2930',wood,1.5)
fret=lambda bar=7: ''.join(line(150,99+i*9,170,99+i*9,'#9c7458',1.4) for i in range(bar))
pegs=lambda y=82: ''.join(rect(x,y+i*10,12,4,cream,dark,1,1) for x in (139,170) for i in range(3))
guitar=lambda: path('M149 156 C128 137 100 144 98 169 Q96 184 108 197 C121 208 86 218 91 248 C95 290 222 291 230 247 C235 218 201 208 212 196 C222 181 222 164 215 154 Q200 139 170 156Z',wood,dark,5)+path('M149 164 C115 142 94 163 111 192 C135 219 97 219 101 246 C106 280 215 282 221 245 C226 215 190 212 209 188 C226 155 207 143 173 165Z','none',cream,2)+neck(89)+pegs()+fret()+rosette(160,196,24)+rect(137,243,46,10,dark)+strings(151,6,87,249)
oud = path('M155 148 Q110 164 92 204 C72 252 101 278 158 279 C211 279 245 254 230 210 Q214 168 167 148Z',wood,dark,5)+path('M157 157 Q112 169 99 207 C81 251 115 269 159 271 C202 271 231 252 223 212 Q208 172 165 157Z','#ebaa62',cream,2)+rect(148,111,23,70,dark)+path('M151 112 169 110 157 77 141 80Z',dark)+''.join(line(145-i*2,83+i*7,168+i,81+i*7,cream,2.8) for i in range(4))+rosette(160,199,23)+rosette(122,218,11)+rosette(196,218,11)+rect(132,246,53,9,dark)+strings(149,7,108,251)
violin=path('M156 151 C148 138 120 132 119 157 C118 174 136 173 130 193 C126 207 112 196 106 219 C92 257 129 266 159 265 C197 269 224 250 216 220 C211 203 194 208 190 193 C183 177 204 179 201 158 C198 138 174 132 165 151Z','#af5530',dark,5)+path('M156 153 C129 134 116 151 126 167 C148 175 143 211 117 207 C101 240 111 255 158 259 C200 258 216 246 210 219 C206 202 181 207 181 185 C181 171 198 171 194 156 C188 143 175 142 166 155Z','#d48241',cream,2)+path('M150 90 166 90 170 186 148 186Z','#3f3137',dark)+oval(158,83,10,12,dark)+pegs(92)+path('M145 245 173 245 165 219 153 219Z','#3c3238',dark)+line(143,207,176,207,cream,4)+strings(151,5,92,242)+path('M132 185 q-16 2 -10 17 t-4 12 m67 -29 q16 2 10 17 t4 12',s=dark,w=3)+line(239,82,242,258,dark,4)+line(233,82,236,251,'#988265',1.7)+rect(236,239,7,17,ink)
piano=path('M72 164 V111 Q75 96 111 101 L193 94 Q252 86 266 124 Q277 155 245 177 L177 199 72 200Z','#25354b','#192432',5)+path('M71 111 187 82 258 104 176 131Z','#496383','#192432',4)+line(238,108,216,153,silver,4)+path('M91 194 88 252 100 252 107 194 M166 199 165 261 175 261 182 195 M238 176 226 239 238 239 248 174','#25354b','#192432',4)+rect(65,155,129,47,'#192432',ink,4)+rect(69,161,122,28,'#fffaf1',ink,2,2)+''.join(line(75+i*9,162,75+i*9,188,ink,1) for i in range(13))+''.join(rect(73+i*9,161,5,17,ink,ink,0,1) for i in [0,1,3,4,5,7,8,10,11,12])+line(133,206,134,243,silver,4)+line(134,243,144,243,gold,3)
flute=rect(55,144,203,27,'#a1b6c6',ink,10,4)+rect(46,143,15,29,'#d6e4ec',ink,3)+rect(252,144,21,26,light,ink,3)+line(60,150,251,150,light,2)+oval(75,157,10,6,'#496479',ink,2)+''.join(oval(x,158,7.5,10,light,'#526f86',2)+line(x,142,x,133,'#5d788a',2) for x in (107,127,148,176,194,213,237))+line(99,132,241,132,metal,3)
qanun=path('M77 203 172 111 252 111 259 213 86 229Z','#97532f',dark,5)+path('M82 197 171 101 250 100 253 207 91 217Z','#dda362',dark,4)+path('M169 109 188 109 136 209 89 210Z','#9b552c',dark,2)+path('M114 176 138 148 148 154 125 184Z',cream,dark,2)+path('M151 133 169 116 178 118 164 138Z',cream,dark,2)+rect(225,106,13,98,'#ad6d42',dark,2,2)+''.join(line(169-i*5.0,111+i*5.0,239,111+i*5.0,'#754b38',1.1) for i in range(19))+''.join(oval(243,113+i*5,2,1.7,cream,dark,0.5) for i in range(19))
def cym(x,y,r):return oval(x,y,r,r*.23,gold,dark,3)+oval(x,y-2,r*.19,r*.12,'#f7d782',dark,1.5)+line(x,y-10,x,y+1,ink,2.1)
def bar(x,y,a,b):return line(x,y,a,b,metal,4)
def foot(x,y):return bar(x,y-37,x,y)+bar(x,y-12,x-18,y)+bar(x,y-12,x+16,y)
def tom(x,y,r,deep,col=accent):
    return rect(x-r,y,2*r,deep,col,ink,9)+oval(x,y+deep-3,r,10,col,ink)+oval(x,y,r,12,cream,ink)+line(x-r+8,y+6,x-r+8,y+deep-4,light,2)+line(x+r-8,y+6,x+r-8,y+deep-4,light,2)
drums=foot(81,259)+foot(241,254)+bar(81,115,81,225)+bar(241,99,241,228)+cym(81,119,26)+cym(241,103,35)+tom(128,138,25,37)+tom(177,130,26,42)+tom(224,180,30,50)+tom(91,175,25,26)+oval(154,211,47,47,accent,ink,4)+oval(154,211,40,40,'#f6f4eb',metal,3)+oval(169,226,8,8,'#27374c',metal,2)+line(121,250,114,260,ink,3)+line(185,247,191,259,ink,3)
harp=path('M95 250 Q120 220 126 175 L148 81 Q170 68 176 90 Q187 113 231 113 L234 142 Q196 132 162 110 L147 189 Q139 228 126 248Z','#dd904b',dark,4)+path('M98 249 Q96 255 97 261 H242 V251 L228 242Z','#be763f',dark,4)+path('M221 247 L222 121 Q233 114 239 127 L241 246Z','#cd8549',dark,4)+''.join(line(x,112+(x-160)*.24,x,251,'#ac8b55' if i%3 else '#b65255',1.9) for i,x in enumerate(range(156,221,8)))+path('M100 251 124 249 148 153',s=cream,w=2)+path('M166 85 Q191 122 230 122',s=cream,w=2)
trumpet=path('M69 152 L218 152 C235 152 248 141 261 127 V190 C244 177 233 168 217 167 H106 C99 167 98 195 116 195 H190 C219 195 219 168 205 168',s=dark,w=12)+path('M69 152 L218 152 C235 152 248 141 261 127 V190 C244 177 233 168 217 167 H106 C99 167 98 195 116 195 H190 C219 195 219 168 205 168',s=gold,w=8)+oval(261,157,10,31,gold,dark,3)+oval(264,157,5,25,'#8f662b',dark,2)+rect(57,144,12,11,gold,dark,2)+''.join(rect(131+i*24,125,10,65,gold,dark,2,2)+rect(127+i*24,119,17,7,cream,dark,2,2) for i in range(3))+line(91,151,124,151,cream,2)
accordion=rect(59,100,54,123,'#b2283c',ink,13,4)+rect(210,100,54,123,'#ba3047',ink,13,4)+path('M109 111 210 104 210 219 110 212Z','#713d48',ink,4)+''.join(path(f'M{x} 112 {x+4} 130 {x} 211',s='#d98687',w=2) for x in range(114,208,7))+rect(68,111,35,100,'#fefff1',ink,4,2)+''.join(line(68,119+i*11,102,119+i*11,ink,1) for i in range(8))+''.join(rect(69,117+i*11,19,5,ink,ink,1,1) for i in (0,1,3,4,5,7))+''.join(oval(x,y,3,3,cream,ink,1) for x in (230,242,252) for y in range(125,205,13))+line(214,121,214,203,'#ea9ba0',2)
tabla=path('M113 144 C118 170 129 182 143 198 C148 211 141 235 127 248 Q155 257 193 248 C179 223 175 208 181 198 C196 180 206 163 209 144Z','#528cab',ink,4)+path('M119 152 Q159 173 204 151 C194 178 177 193 174 204 T184 245',s='#92c0cd',w=5)+path('M141 191 Q160 200 183 191 L176 205 Q159 210 145 205Z',gold,ink,2)+oval(161,247,36,9,'#357385',ink,3)+oval(161,144,49,20,'#efdbc0',ink,4)+oval(161,140,48,18,'#fef0d6',ink,3)+oval(161,141,31,11,'#e7cfae','none')
harmonica=path('M71 152 104 132 254 132 245 192 82 195Z',silver,ink,4)+path('M74 148 108 130 254 132 242 145 74 156Z',light,ink,3)+rect(67,155,179,33,'#6f8090',ink,5,3)+''.join(rect(75+i*17,160,12,14,'#233449',silver,1,1) for i in range(10))+line(75,184,240,184,light,3)+oval(84,151,2,2,ink,'none')+oval(234,149,2,2,ink,'none')
xylo=path('M84 122 247 141 256 207 68 224Z',dark,ink,5)+''.join(rect(x,109+i*3,19,117-i*6,col,ink,4,2)+oval(x+9,119+i*3,3,3,cream,ink,1)+oval(x+9,216-i*3,3,3,cream,ink,1) for i,(x,col) in enumerate(zip(range(73,257,24),['#e96055','#f6a64f','#f4d463','#71bc78','#52a9bd','#6994d3','#9d85d2','#da91b1'])))+line(99,252,194,207,dark,4)+oval(195,207,8,8,accent,ink,2)+line(119,252,233,218,dark,4)+oval(233,217,8,8,accent,ink,2)
sax=path('M162 102 Q182 76 211 95 Q221 103 217 135 L205 185 C187 239 205 251 230 230 Q244 216 235 188',s=dark,w=31)+path('M162 102 Q182 76 211 95 Q221 103 217 135 L205 185 C187 239 205 251 230 230 Q244 216 235 188',s=gold,w=23)+path('M224 198 Q229 187 222 175 L253 163 Q247 180 248 194Z',gold,dark,3)+oval(237,168,18,7,'#fbe09b',dark,2)+path('M156 96 168 104 156 113 135 117 130 112Z','#35465a',ink,2)+''.join(oval(211-i*2.3,114+i*13,4,5,cream,dark,1) for i in range(8))+path('M210 101 Q218 117 208 149 L196 198 Q188 225 201 236',s=cream,w=2.5)
cymbals=group(cym(120,140,62)+path('M62 140 Q119 119 177 139',s='#eada9f',w=2.5)+path('M112 135 q8 -14 16 0',s=dark,w=4),'rotate(-19 120 140)')+group(cym(197,202,65)+path('M137 202 Q197 180 257 201',s='#eada9f',w=2.5)+path('M188 197 q8 -16 17 0',s=dark,w=4),'rotate(18 197 202)')
triangle=path('M215 225 H89 Q80 225 85 214 L146 111 Q152 101 160 111 L230 226',s=ink,w=12)+path('M215 225 H89 Q80 225 85 214 L146 111 Q152 101 160 111 L230 226',s=silver,w=8)+path('M153 113 C152 89 166 81 170 92 Q172 102 158 105',s='#cf5670',w=4)+line(247,116,160,177,ink,5)+line(246,114,160,174,metal,2)+oval(249,114,4,4,silver,ink,1)
daf=group(oval(160,166,68,73,'#c6874e',dark,7)+oval(164,159,65,71,'#efbc77',dark,4)+oval(164,159,55,61,'#fff1d1','#ad723f',4)+path('M129 127 Q150 99 178 111',s='#fffaf2',w=5)+''.join(oval(118+i*8,196+i*4,1.8,1.8,ink,'none') for i in range(5)),'rotate(-26 162 161)')
def maraca(x,y,col):
    return rect(x-6,y+28,12,75,wood,dark,6)+oval(x,y,27,39,col,ink,3)+path(f'M{x-26} {y+5} l10 -12 8 12 9 -12 8 12 8 -12 10 12',s=cream,w=4)+path(f'M{x-15} {y-20} q5 -10 13 -9',s=cream,w=2)
maracas=group(maraca(119,137,'#d75459'),'rotate(-23 119 137)')+group(maraca(200,132,'#51a798'),'rotate(24 200 132)')
bell=path('M153 124 154 90 Q154 82 160 82 Q166 82 168 90 L167 126Z',dark,ink,3)+path('M107 222 Q126 199 130 170 C131 143 144 124 161 122 C180 123 191 141 193 170 Q197 198 215 222Z',gold,dark,4)+oval(161,223,57,11,'#ffe1a2',dark,3)+oval(161,229,9,11,'#ae653f',dark,2)+path('M146 142 Q138 155 136 175',s=cream,w=5)+path('M109 193 q-9 5 -14 12 M213 193 q9 5 14 12',s='#9aaaaf',w=2)
gong=path('M77 252 V91 H244 V252 M65 252 H93 M232 252 H257',s='#435668',w=9)+line(131,94,133,118,dark,4)+line(190,94,189,119,dark,4)+oval(160,173,58,58,'#9c663b',dark,4)+oval(160,173,51,51,'#f1bb58',dark,2)+oval(160,173,40,40,'#db9850','#bd834b',2)+oval(160,173,12,12,gold,dark,2)+path('M196 227 228 199',s=dark,w=6)+oval(228,199,7,7,'#a73d43',ink,2)+path('M131 146 q8 -10 22 -12',s=cream,w=3)
art={'oud':angle(oud,15),'violin':angle(violin,11),'piano':piano,'guitar':angle(guitar(),23),'flute':angle(flute,-33),
     'qanun':qanun,'drums':drums,'harp':harp,'trumpet':angle(trumpet,-12),'accordion':angle(accordion,-9),
     'tabla':tabla,'harmonica':angle(harmonica,-21),'xylophone':angle(xylo,-15),'saxophone':group(sax,'translate(-34 -8) scale(1.05)'),
     'cymbals':cymbals,'triangle':triangle,'daf':daf,'maracas':maracas,'bell':bell,'gong':gong}
for name,body in art.items():
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320"><rect width="320" height="320" fill="#fafcfe"/>{shadow()}{body}</svg>'
    with TemporaryDirectory() as tmp:
        src=Path(tmp)/'instrument.svg'
        png=Path(tmp)/'instrument.png'
        src.write_text(svg)
        subprocess.run(['inkscape',str(src),'--export-filename='+str(png),'--export-width=480'],check=True,capture_output=True)
        with Image.open(png) as image:
            image.convert('RGB').save(OUT/f'instrument-easy-{name}.webp',quality=90,method=6)
