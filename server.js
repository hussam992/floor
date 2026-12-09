// سيرفر لعبة The Floor — Node.js + Socket.IO
// قواعد: من 2 إلى 20 لاعباً حقيقياً فقط (لا لاعبين آليين). السيرفر هو الحَكَم الوحيد للساعات والإجابات والمربعات.
const express = require('express'), http = require('http'), path = require('path');
const { Server } = require('socket.io');
const app = express(), srv = http.createServer(app), io = new Server(srv,{maxHttpBufferSize:16384,connectionStateRecovery:{maxDisconnectionDuration:45000,skipMiddlewares:false},pingInterval:10000,pingTimeout:20000});
const pub = path.join(__dirname, 'public');
app.use((req,res,next)=>{if (/^\/(questions\.json|library-report\.json|raw)([./]|$)/i.test(req.path)) return res.sendStatus(404);next();});
app.use(express.static(pub));

const { rotateDeck } = require('./server/geography');
const { shuffleSections } = require('./public/geo-deck');
const lastGeography = new Map();
const { categories: Q, hasPhotos } = require('./server/catalog').loadCatalog();
app.get('/api/solo-categories',(req,res)=>res.json(Q.filter(c=>c.items.length).map(c=>({n:c.n,e:c.e,...(c.ordered&&{ordered:true,regions:c.regions}),i:c.items.map(x=>[x.img,...x.a])}))));
app.get('/api/credits',(req,res)=>res.json(Q.flatMap(c=>c.items.filter(x=>x.credit).map(x=>({credit:x.credit,source:x.source,licenseUrl:x.licenseUrl})))));
const CH = require('./server/chars.json');
console.log('الفئات:', Q.length, hasPhotos ? '(صور حقيقية)' : '(إيموجي احتياطي)');

const MIN_P = 2, MAX_P = 20, DUEL_SECS = +process.env.DUEL_SECS || 45, MAX_DUELS = +process.env.MAX_DUELS || 100;   // سقف المبارزات في المباراة
const PER = { 2: 10, 3: 6, 4: 5, 5: 4, 6: 3, 7: 2, 8: 2, 9: 2, 10: 2 };      // مربعات كل لاعب (11 فأكثر: مربع واحد)
const perOf = n => PER[n] || 1;
const colsOf = N => N <= 12 ? 4 : N == 16 ? 4 : N == 18 ? 6 : 5;               // عدد أعمدة اللوحة حسب حجمها
const nbs = (i, cols, N) => { const c = i % cols, o = []; if (c > 0) o.push(i - 1); if (c < cols - 1 && i + 1 < N) o.push(i + 1); if (i - cols >= 0) o.push(i - cols); if (i + cols < N) o.push(i + cols); return o; };
const rnd = n => Math.random() * n | 0;
const shuffle = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
const { decideVoice } = require('./server/answers');
const { performance } = require('node:perf_hooks');
const crypto = require('node:crypto');
const rooms = Object.create(null), room = s => rooms[s.data.code], live = R => R.pl.filter(p => !p.dc);

io.on('connection', s => {
  let events=0, windowStart=Date.now(); s.use(([event],next)=>{if(Date.now()-windowStart>1000){events=0;windowStart=Date.now();} if(++events>25)return;next();});
  const join = (R, name) => { s.join(R.code); s.data.code = R.code; R.pl.push({ sid: s.id, name: (name || 'لاعب').toString().slice(0, 12), dc: false }); lobby(R); };
  s.on('create', name => {
    if(room(s)||Object.keys(rooms).length>=200)return s.emit('err','غادر الغرفة أولاً أو حاول لاحقاً');
    let code; do code = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[rnd(32)]).join(''); while (rooms[code]);
    join(rooms[code] = { code, pl: [], st: 'lobby', host: s.id, own: [], cat: [], cur: -1, D: null }, name);
  });
  s.on('join', (payload) => {
    if(room(s)||!payload||typeof payload!=='object')return; const {code,name}=payload;
    const R = rooms[String(code || '').toUpperCase()];
    if (!R) return s.emit('err', 'الغرفة غير موجودة');
    if (R.st != 'lobby') return s.emit('err', 'المباراة بدأت');
    if (R.pl.length >= MAX_P) return s.emit('err', 'الغرفة ممتلئة (20 لاعباً)');
    join(R, name);
  });
  s.on('face', i => {
    const R = room(s); if (!R || R.st != 'lobby' || !Number.isInteger(i) || i < 0 || i >= CH.length) return;
    const me = R.pl.find(p => p.sid == s.id);
    if (!me)return;
    if (R.pl.some(p => p !== me && p.face === i)) return s.emit('err', 'هذه الشخصية محجوزة');
    me.face = i; lobby(R);
  });
  s.on('start', () => {
    const R = room(s); if (!R || R.host != s.id || R.st != 'lobby') return;
    if (R.pl.length < MIN_P) return s.emit('err', 'يلزم لاعبان على الأقل لبدء اللعبة');
    toPick(R);
  });
  s.on('cats', arr => {
    const R = room(s); if (!R || R.st != 'pick' || !Array.isArray(arr) || arr.length != R.k || !arr.every(i => Number.isInteger(i) && i >= 0 && i < Q.length)) return;
    const p = R.pl.find(p => p.sid == s.id); if (!p) return; p.picks = arr;
    const L = live(R), waiting = L.filter(p => !p.picks).length;
    io.to(R.code).emit('picked', { done: L.length - waiting, total: L.length });
    if (!waiting) begin(R);
  });
  s.on('pick', cell => {
    const R = room(s); if (!R || !R.pickFor || R.pickFor.sid != s.id || !R.pickFor.cells.includes(cell)) return;
    clearTimeout(R.pt); const c = R.pickFor.c; R.pickFor = null; go(R, c, cell);
  });
  s.on('cont', yes => { // الفائز يقرر: يكمل الاحتلال أم يتوقف
    const R = room(s); if (!R || R.cw == null || R.pl[R.cw].sid != s.id) return;
    clearTimeout(R.pt); const c = R.cw; R.cw = null; yes ? startTurn(R, c) : nextStarter(R);
  });
  const side = R => { const D = R && R.D; if (!D) return -1; return R.pl[D.c].sid == s.id ? 0 : R.pl[D.d].sid == s.id ? 1 : -1; };
  s.on('ans', payload => {
    const {qid,txts,final}=payload||{};
    const R = room(s), D = R && R.D; if (!D || side(R) != D.turn || !Array.isArray(txts) || txts.length>14 || qid !== `${D.id}:${D.k}` || !txts.every(t=>typeof t==='string'&&t.length<=120)) return;
    if(!charge(R))return;
    const cur = D.deck[D.k % D.deck.length];
    const decision=decideVoice(txts,cur.a,{childPronunciation:true,final:final===true,
      cards:D.cat.items,current:cur,getAliases:card=>card.a});
    if(decision==='pass')return passTurn(R,D);
    if(decision==='answer') {
      markSeen(R,D); D.flash = '✅ جواب الصورة السابقة (' + R.pl[D.sides[D.turn]].name + '): ' + cur.a[0]; D.k++; D.turn ^= 1; emit(R);
    }
  });
  function passTurn(R,D){
    const it = D.deck[D.k % D.deck.length];
    markSeen(R,D); D.t[D.turn] -= 3; if(D.t[D.turn]<=0)return endDuel(R,D.turn);
    D.k++;
    D.flash = `⏭️ تخطي −3 ثوانٍ — جواب الصورة السابقة: ${it.a[0]}`;emit(R);
  }
  s.on('pass', qid => {
    const R = room(s), D = R && R.D; if (!D || side(R) != D.turn || qid !== `${D.id}:${D.k}`) return;
    if(charge(R))passTurn(R,D);
  });
  if(s.recovered){const R=room(s);const p=R?.pl.find(p=>p.sid===s.id);if(p){clearTimeout(p.dropTimer);p.offline=false; if(R.st==='lobby')lobby(R);else if(R.st==='pick'&&!p.picks)s.emit('catphase',{k:R.k,N:R.N,cols:R.cols,players:R.pl.length,cats:Q.map(c=>({n:c.n,e:c.e})),secs:60});else if(R.st==='play'){state(R);if(R.D)emit(R);if(R.pickFor?.sid===s.id)s.emit('pick',{cells:R.pickFor.cells,secs:15});}}}
  s.on('disconnect', () => {
    const R = room(s); if (!R) return;
    const pending=R.pl.find(p=>p.sid===s.id);if(!pending)return;pending.offline=true;
    pending.dropTimer=setTimeout(()=>{if(!pending.offline||rooms[R.code]!==R)return;
    if (R.st == 'lobby') {
      R.pl = R.pl.filter(p => p.sid != s.id);
      if (!R.pl.length) return delete rooms[R.code];
      if (R.host == s.id) R.host = R.pl[0].sid;
      return lobby(R);
    }
    const p = R.pl.find(p => p.sid == s.id); if (p) { p.sid = null; p.dc = true; }   // المنسحب يخسر مبارزاته تلقائياً، بلا لاعب آلي يحل مكانه
    if (!live(R).length) { clearTimeout(R.pt); clearTimeout(R.pickT); R.D && clearInterval(R.D.iv); return delete rooms[R.code]; }
    if (R.st == 'pick') { if (!live(R).some(p => !p.picks)) begin(R); return; }
    if ((R.pickFor && R.pickFor.sid == s.id) || R.cw === R.pl.indexOf(p)) { clearTimeout(R.pt); R.pickFor = null; R.cw = null; setTimeout(() => nextStarter(R), 300); }
    },45000);
  });
});

const lobby = R => io.to(R.code).emit('lobby', { code: R.code, host: R.host, players: R.pl.map(p => ({ name: p.name, face: p.face })), min: MIN_P, max: MAX_P });
const state = R => io.to(R.code).emit('state', { own: R.own, cat: R.cat.map(i => ({ n: Q[i].n, e: Q[i].e })), names: R.pl.map(p => p.name), faces: R.pl.map(p => p.face), k: R.k, duels: R.duels, max: MAX_DUELS, cols: R.cols, home: R.home, left: new Set(R.own).size });

function toPick(R) { // مرحلة اختيار الفئات: كل لاعب يختار فئة لكل مربع من مربعاته
  const free = shuffle([...CH.keys()].filter(f => !R.pl.some(p => p.face === f)));
  R.pl.forEach(p => { if (p.face === undefined) p.face = free.pop(); });
  R.pl = shuffle(R.pl);
  const P = R.pl.length, k = perOf(P), N = P * k;
  Object.assign(R, { k, N, cols: colsOf(N), st: 'pick' });
  io.to(R.code).emit('catphase', { k, N, cols: R.cols, players: P, cats: Q.map(c => ({ n: c.n, e: c.e })), secs: 60 });
  R.pickT = setTimeout(() => begin(R), 60000);
}

function begin(R) {
  if (R.st != 'pick') return; clearTimeout(R.pickT); R.st = 'play';
  const { k, N, cols } = R, rows = Math.ceil(N / cols), order = [];
  for (let r = 0; r < rows; r++) { const row = []; for (let c = 0; c < cols && r * cols + c < N; c++) row.push(r * cols + c); if (r % 2) row.reverse(); order.push(...row); } // مسار متعرّج: كل كتلة مربعات متجاورة
  R.own = Array(N); R.cat = Array(N); R.home = []; R.chosen = new Set(); R.cw = null; R.duels = 0; R.wins = R.pl.map(() => 0);
  R.pl.forEach((p, o) => {
    const cells = order.slice(o * k, (o + 1) * k), picks = p.picks || Array.from({ length: k }, () => rnd(Q.length));
    cells.forEach((c, j) => { R.own[c] = o; R.cat[c] = picks[j]; });
    R.home[o] = cells[k >> 1];
  });
  R.pl.forEach((p, i) => p.sid && io.to(p.sid).emit('start', { you: i }));
  state(R); setTimeout(() => nextStarter(R), 2500);
}

const aliveOf = R => [...new Set(R.own)].sort((a, b) => a - b);
function checkOver(R) {
  const a = aliveOf(R); if (a.length != 1) return false;
  state(R); R.st = 'done'; io.to(R.code).emit('over', { winner: R.pl[a[0]].name, face: R.pl[a[0]].face });
  setTimeout(() => delete rooms[R.code], 60000); return true;
}
// انتهى سقف المبارزات: يفوز صاحب أكثر المربعات؛ عند التعادل الأكثر انتصاراً في المبارزات، ثم القرعة
function endByLimit(R) {
  const cnt = {}; R.own.forEach(o => cnt[o] = (cnt[o] || 0) + 1);
  const st = Object.keys(cnt).map(Number).map(o => ({ o, sq: cnt[o], w: R.wins[o], r: Math.random() })).sort((a, b) => b.sq - a.sq || b.w - a.w || a.r - b.r);
  const top = st[0], tie = st[1] && st[1].sq == top.sq && st[1].w == top.w;
  state(R); R.st = 'done';
  io.to(R.code).emit('over', { winner: R.pl[top.o].name, face: R.pl[top.o].face, reason: 'limit', tie: !!tie, squares: top.sq, wins: top.w, max: MAX_DUELS });
  setTimeout(() => delete rooms[R.code], 60000);
}
// القرعة: تختار عشوائياً لاعباً لم يقع عليه الاختيار مسبقاً؛ إذا انتهى الجميع تبدأ دورة جديدة
function nextStarter(R) {
  if (!rooms[R.code] || R.st != 'play' || checkOver(R)) return;
  const ok = aliveOf(R).filter(o => !R.pl[o].dc);
  if (!ok.length) return delete rooms[R.code];
  let pool = ok.filter(o => !R.chosen.has(o)); if (!pool.length) { R.chosen.clear(); pool = ok; }
  const w = pool[rnd(pool.length)]; R.chosen.add(w);
  state(R); io.to(R.code).emit('roulette', { pool: pool.map(o => ({ i: o, name: R.pl[o].name, face: R.pl[o].face })), winner: w });
  R.pt = setTimeout(() => startTurn(R, w), 4300);
}
function startTurn(R, c) {
  if (!rooms[R.code] || R.st != 'play' || checkOver(R)) return;
  if (R.pl[c].dc || !R.own.includes(c)) return nextStarter(R);
  const cells = R.own.map((o, i) => o != c && nbs(i, R.cols, R.N).some(k => R.own[k] == c) ? i : -1).filter(i => i >= 0);
  if (!cells.length) return nextStarter(R);
  const pc = R.pl[c]; state(R); R.pickFor = { sid: pc.sid, cells, c };
  io.to(R.code).emit('announce', (R.duels == MAX_DUELS - 1 ? '⚠️ آخر مبارزة! ' : '') + pc.name + ' يختار خصماً...');
  io.to(pc.sid).emit('pick', { cells, secs: 15 });
  R.pt = setTimeout(() => { R.pickFor = null; go(R, c, cells[rnd(cells.length)]); }, 15000);
}
function go(R, c, cell) {
  const d = R.own[cell];
  if (R.pl[d].dc) { io.to(R.code).emit('announce', R.pl[d].name + ' انسحب — تنتقل مربعاته تلقائياً'); return setTimeout(() => finish(R, c, cell, true, true), 1200); }
  startDuel(R, c, cell);
}
function nextDeck(R,cat){
  const category=Q[cat],all=category.items;
  if(category.ordered){
    R.geoOffsets ||= new Map();
    R.geography ||= new Map();
    if(!R.geography.has(cat)){
      const batch=shuffleSections(all,category.regions,lastGeography.get(cat));
      R.geography.set(cat,batch);
      lastGeography.set(cat,batch);
    }
    return rotateDeck(R.geography.get(cat),R.geoOffsets.get(cat)||0);
  }
  R.seen ||= new Map();
  let seen=R.seen.get(cat)||new Set(),fresh=shuffle(all.filter(x=>!seen.has(x.img)));
  if(!fresh.length){seen=new Set();fresh=shuffle(all);}
  R.seen.set(cat,seen);
  return fresh;
}
function markSeen(R,D){if(!D.cat.ordered)R.seen.get(R.cat[D.cell]).add(D.deck[D.k%D.deck.length].img);}
function startDuel(R, c, cell) {
  const d = R.own[cell], D = R.D = { id: crypto.randomUUID(), last: performance.now(), c, d, cell, sides: [c, d], t: [DUEL_SECS, DUEL_SECS], turn: 0, k: 0, flash: '', n: 0, cat: Q[R.cat[cell]], deck: nextDeck(R,R.cat[cell]) };
  D.iv = setInterval(() => {
    if (R.pl[D.c].dc || R.pl[D.d].dc) return endDuel(R, R.pl[D.c].dc ? 0 : 1);
    if(!charge(R))return;
    if (++D.n % 3 == 0) emit(R);
  }, 100);
  emit(R);
}
function charge(R){const D=R.D;if(!D)return false;const now=performance.now();D.t[D.turn]-=(now-D.last)/1000;D.last=now;if(D.t[D.turn]<=0){endDuel(R,D.turn);return false;}return true;}
const emit = R => {
  const D = R.D;
  if (!D) return;
  if(D.cat.ordered && D.lastGeoQuestion!==D.k){
    D.lastGeoQuestion=D.k;
    const cat=R.cat[D.cell];
    R.geoOffsets.set(cat,((R.geoOffsets.get(cat)||0)+1)%D.deck.length);
  }
  io.to(R.code).emit('duel', { id: D.id, qid: `${D.id}:${D.k}`, sides: D.sides, names: D.sides.map(i => R.pl[i].name), faces: D.sides.map(i => R.pl[i].face), t: D.t.map(x => Math.max(0, +x.toFixed(1))), turn: D.turn, item: D.deck[D.k % D.deck.length].img, cat: D.cat.e + ' ' + D.cat.n, flash: D.flash }); };
function endDuel(R, loserSide) { const D = R.D; clearInterval(D.iv); R.D = null; finish(R, D.c, D.cell, loserSide == 1, loserSide == 1 && R.pl[D.d].dc); }
// الفائز يأخذ المربع المتنازع عليه فقط. إذا نزلت مربعات الخاسر عن نصف عدد مربعاته الابتدائي يُقصى وتنتقل كل مربعاته للفائز.
function finish(R, c, cell, challengerWon, forfeit) {
  const d = R.own[cell]; let text, elim = null;
  if (challengerWon) {
    R.own[cell] = c;
    if (forfeit || !R.own.includes(d)) { elim = d; R.own = R.own.map(o => o == d ? c : o); }
    text = elim != null ? `❌ ${R.pl[d].name} خرج من اللعبة! 🏆 ${R.pl[c].name} أخذ كل مربعاته` : `🏆 ${R.pl[c].name} احتل مربعاً من ${R.pl[d].name}`;
  } else text = `🛡️ ${R.pl[d].name} صدّ ${R.pl[c].name} وحافظ على مربعه`;
  if (!forfeit) { R.duels++; R.wins[challengerWon ? c : d]++; }
  io.to(R.code).emit('duelEnd', { text, winner: challengerWon ? c : d, loser: challengerWon ? d : c, cell, eliminated: elim });
  state(R);
  setTimeout(() => {
    if (checkOver(R)) return;
    if (R.duels >= MAX_DUELS) return endByLimit(R);
    if (challengerWon && !R.pl[c].dc) { // الفائز يختار: يكمل أو يتوقف (يتوقف تلقائياً بعد 12 ثانية)
      R.cw = c; io.to(R.pl[c].sid).emit('cont', { secs: 12 });
      io.to(R.code).emit('announce', R.pl[c].name + ' يقرر: يكمل الاحتلال أم يتوقف؟');
      R.pt = setTimeout(() => { R.cw = null; nextStarter(R); }, 12000);
    } else nextStarter(R);
  }, 3500);
}
srv.listen(process.env.PORT || 3000, () => console.log('http://localhost:' + (process.env.PORT || 3000)));
