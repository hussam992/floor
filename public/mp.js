// عميل وضع الأصدقاء (يعمل فقط عندما تُخدَّم الصفحة من server.js)
window.MP = (() => {
  let sentFace = false, myFace = -1, fx = {}, prog = false, wins = 0, myCat = -1, sk, me = -1, S = null, L = null, D = null, rec = null, pick = null, msg = '', curId = 0, mySide = -1;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const isImg = u => /^(img\/|https?:)/.test(u);
  const saved = () => { try { return localStorage.getItem('fl_name') || ''; } catch (e) { return ''; } };
  function connect(cb) {
    const go = () => { if (!sk) { sk = io(); bind(); } cb(); };
    if (window.io) return go();
    const s = document.createElement('script'); s.src = '/socket.io/socket.io.js'; s.onload = go;
    s.onerror = () => menu('السيرفر غير مشغّل — شغّل: npm start'); document.head.appendChild(s);
  }
  function open() {
    sentFace = false; try { const j = JSON.parse(localStorage.getItem('fl_me')); if (j && j.face >= 0) myFace = j.face; } catch (e) {}
    app.innerHTML = `<h1 style="font-size:30px">👥 مع الأصدقاء</h1>
    <input id="nm" placeholder="اسمك" maxlength="12" value="${esc(saved())}">
    <button class="y" id="mk">إنشاء غرفة</button>
    <input id="cd" placeholder="رمز الغرفة" maxlength="4" style="text-transform:uppercase;text-align:center;letter-spacing:6px">
    <button id="jn">انضمام</button><div class="msg" id="er"></div><button id="bk" style="background:#333">رجوع</button>`;
    const nm = () => { const v = $('#nm').value.trim(); try { localStorage.setItem('fl_name', v); } catch (e) {} return v || 'لاعب'; };
    $('#mk').onclick = () => connect(() => sk.emit('create', nm()));
    $('#jn').onclick = () => connect(() => sk.emit('join', { code: $('#cd').value.trim(), name: nm() }));
    $('#bk').onclick = () => menu();
  }
  function bind() {
    sk.on('err', m => { const e = $('#er'); if (e) e.textContent = m; });
    sk.on('lobby', d => { L = d; if (!sentFace && myFace >= 0) { sentFace = true; sk.emit('face', myFace); } drawLobby(); });
    sk.on('catphase', d => drawCats(d));
    sk.on('roulette', d => drawRoulette(d));
    sk.on('cont', d => showCont(d));
    sk.on('picked', d => { const e = $('#wt'); if (e && cph) e.textContent = `جاهز ${d.done} من ${d.total}`; });
    sk.on('start', d => { window.__prev = null; me = d.you; myCat = -1; wins = 0; prog = false; S = null; D = null; msg = ''; });
    sk.on('state', d => { S = d; if (!D && !prog) drawBoard(); });
    sk.on('announce', t => { msg = t; if (!D && S && !prog) drawBoard(); });
    sk.on('pick', d => { const cm = document.getElementById('cm'); if (cm) cm.remove(); FX.alert(); pick = d; prog = false; msg = '🎯 دورك! اختر خصماً من المربعات المضيئة'; drawBoard(); });
    sk.on('duel', d => {
      D = d; prog = false; drawDuel();
      if (D.id != fx.id) { fx = { id: D.id, turn: D.turn, flash: '', tk: 99 }; }
      if (D.flash !== fx.flash) { fx.flash = D.flash; if (/✅/.test(D.flash)) { FX.correct(); pulse('pic', 'ok'); } else if (/تخطي/.test(D.flash)) FX.pass(); }
      if (D.turn !== fx.turn) { fx.turn = D.turn; FX.turn(); }
      const mi = D.sides.indexOf(me); if (mi >= 0 && D.turn == mi && D.t[mi] <= 5 && D.t[mi] > 0 && Math.ceil(D.t[mi]) !== fx.tk) { fx.tk = Math.ceil(D.t[mi]); FX.tick(); }
    });
    sk.on('duelEnd', d => { D = null; if (d.winner == me) { wins++; FX.win(); confetti(); } else if (d.loser == me) { FX.lose(); shake(); } stopRec(); pick = null; msg = d.text; });
    sk.on('ok', () => { try { rec && rec.abort(); } catch (e) {} });
    sk.on('over', d => { stopRec(); if (S && d.winner == S.names[me]) { FX.win(); confetti(); } app.innerHTML = `<h1>${d.winner == (S && S.names[me]) ? '🏆 أنت البطل!' : '🏆 البطل: ' + esc(d.winner)}</h1>${fimg(d.face, 'pf')}${d.reason == 'limit' ? `<div class="msg" style="font-size:14px">انتهت المبارزات (${d.max}) — الفوز لصاحب أكثر المربعات: ${d.squares}${d.tie ? ' (تعادل في المربعات فحُسم بعدد الانتصارات/القرعة)' : ''}</div>` : ''}${S ? progressHTML(S.own, S.names, me, wins, S.faces, S.cols) : ''}<button class="y" id="ag">القائمة الرئيسية</button>`; $('#ag').onclick = () => menu(); });
    sk.on('disconnect', () => menu('انقطع الاتصال بالسيرفر'));
  }
const PER = { 2: 10, 3: 6, 4: 5, 5: 4, 6: 3, 7: 2, 8: 2, 9: 2, 10: 2 }, perOf = n => PER[n] || 1;
  function drawLobby() {
    const host = sk.id == L.host, n = L.players.length, k = perOf(n), N = n * k;
    app.innerHTML = `<h1 style="font-size:28px">غرفة الأصدقاء</h1>
    <div class="top"><span>رمز الغرفة</span><b style="font-size:30px;letter-spacing:6px">${L.code}</b></div>
    <div class="top" style="flex-direction:column;align-items:stretch;gap:6px">${L.players.map((p, i) => `<div>${i ? '👤' : '👑'} ${fimg(p.face, 'pfs')}${esc(p.name)}</div>`).join('')}</div>
    <p class="sub" style="font-size:13px;margin:0">اللاعبون: ${n} / 20 (الحد الأدنى 2) — الجميع لاعبون حقيقيون بلا كمبيوتر.<br>${n >= 2 ? `اللوحة: ${N} مربعاً · لكل لاعب ${k} ${k > 2 ? 'مربعات' : k == 2 ? 'مربعان' : 'مربع'}` : 'بانتظار لاعب واحد على الأقل...'}</p>
    <div class="sub" style="margin:0">اختر شخصيتك:</div>
    <div class="chars">${CH.map((c, i) => `<div class="ch ${myFace === i ? 'sel' : ''} ${L.players.some(p => p.face === i) && myFace !== i ? 'off' : ''}" data-f="${i}">${fimg(i)}<span>${c.name}</span></div>`).join('')}</div>
    ${host ? `<button class="g" id="go" ${n >= 2 ? '' : 'disabled'}>▶ ابدأ اللعبة</button>` : '<div class="msg">بانتظار المضيف...</div>'}`;
    if (host && n >= 2) $('#go').onclick = () => sk.emit('start');
    document.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { myFace = +b.dataset.f; sk.emit('face', myFace); });
  }
  let rl = 0, lastPass = 0;
  function drawRoulette(d) { // قرعة عشوائية: من يبدأ؟
    const my = ++rl, P = d.pool, wi = P.findIndex(p => p.i == d.winner), STEPS = 24, seq = [];
    const r0 = ((wi - (STEPS - 1)) % P.length + P.length) % P.length;
    for (let i = 0; i < STEPS; i++) seq.push(P[(r0 + i) % P.length]);
    const draw = (p, fin) => {
      if (!document.getElementById('rn')) app.innerHTML = `<h1 style="font-size:24px;margin:6px 0">🎲 من يبدأ الدور؟</h1>
        <p class="sub" style="margin:0;font-size:13px">قرعة عشوائية بين اللاعبين الذين لم يأتِ دورهم بعد (${P.length})</p>
        <div style="background:var(--panel);border:1px solid var(--line);border-radius:20px;padding:26px 14px;text-align:center"><div id="rf"></div><div id="rn" style="font-size:28px;font-weight:800;margin-top:10px"></div></div>
        <div class="msg" id="rm" style="font-size:20px;color:var(--gold)"></div>`;
      document.getElementById('rf').innerHTML = fimg(p.face).replace('<img ', '<img style="width:150px;height:150px;border-radius:50%;object-fit:cover;border:3px solid #fff;display:block;margin:auto" ');
      document.getElementById('rn').textContent = p.name;
      document.getElementById('rm').textContent = fin ? '🏁 الدور على ' + p.name + (p.i == me ? ' — أنت!' : '') : '...';
    };
    let i = 0; const step = () => { if (my != rl) return; draw(seq[i], i == STEPS - 1); FX.tick(); if (i == STEPS - 1) { FX.win(); return; } const dl = 60 + i * i * .35; i++; setTimeout(step, dl); };
    step();
  }
  function showCont(d) {
    const old = document.getElementById('cm'); if (old) old.remove();
    const m = document.createElement('div'); m.className = 'modal'; m.id = 'cm';
    m.innerHTML = `<div class="mbox"><h2 style="margin:0">🏆 فزت بالمبارزة!</h2><p style="margin:0">هل تكمل احتلال الأرض أم تتوقف؟</p>
      <button class="g" id="c1">⚔️ أكمل الاحتلال</button><button id="c0" style="background:#333">✋ توقف</button><div class="msg" id="cn" style="font-size:12px;min-height:0"></div></div>`;
    document.body.appendChild(m); FX.alert();
    let s = d.secs; const iv = setInterval(() => { s--; const e = document.getElementById('cn'); if (e) e.textContent = `يتوقف تلقائياً بعد ${s} ثانية`; if (s <= 0) { clearInterval(iv); m.remove(); } }, 1000);
    const ans = y => { clearInterval(iv); m.remove(); sk.emit('cont', y); };
    document.getElementById('c1').onclick = () => ans(true); document.getElementById('c0').onclick = () => ans(false);
  }
  let cph = null, counts = [];
  const total = () => counts.reduce((a, b) => a + b, 0);
  function drawCats(d) { if (d) { cph = d; counts = new Array(d.cats.length).fill(0); }
    app.innerHTML = `<h1 style="font-size:22px;margin:6px 0">اختر فئات مربعاتك</h1>
    <p class="sub" style="margin:0;font-size:13px">لوحة ${cph.N} مربعاً (${cph.cols}×${Math.ceil(cph.N / cph.cols)}) · لكل لاعب ${cph.k} — اختر فئة لكل مربع، ويمكنك تكرار الفئة</p>
    <div class="top"><span>اخترت</span><b>${total()} / ${cph.k}</b></div>
    <div class="grid" style="grid-template-columns:repeat(2,1fr)">${cph.cats.map((c, i) => `<button data-k="${i}" style="${counts[i] ? 'background:var(--green)' : ''}">${c.e} ${c.n}${counts[i] ? ' ×' + counts[i] : ''}</button>`).join('')}</div>
    <button id="rs" style="background:#333">مسح الاختيار</button><button class="g" id="ok" ${total() == cph.k ? '' : 'disabled'}>جاهز ✓</button>
    <div class="msg" id="wt" style="font-size:12px">يُكمَّل ما لم تختره عشوائياً بعد ${cph.secs} ثانية</div>`;
    document.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { if (total() < cph.k) { counts[+b.dataset.k]++; drawCats(); } });
    $('#rs').onclick = () => { counts.fill(0); drawCats(); };
    $('#ok').onclick = () => { const a = []; counts.forEach((n, i) => { for (let j = 0; j < n; j++) a.push(i); }); sk.emit('cats', a); app.innerHTML = '<h1 style="font-size:22px">✅ تم اختيارك</h1><div class="msg" id="wt">بانتظار باقي اللاعبين...</div>'; };
  }
  function drawBoard() {
    if (!S) return;
    const can = new Set(pick ? pick.cells : []), out = !S.own.includes(me);
    app.innerHTML = `<div class="top"><span>🏆 ${S.left} · ⚔️ ${S.duels}/${S.max}</span><span>${out ? '👀 تشاهد' : `مربعاتك: ${S.own.filter(o => o == me).length} (للبقاء ≥ ${Math.ceil(S.k / 2)})`}</span></div>
    ${arena(S.own, S.cat, S.names, me, i => can.has(i), S.faces, S.cols, S.home)}
    <div class="msg">${esc(msg)}</div><button id="pg">📊 تقدمك</button>`;
    $('#pg').onclick = () => { prog = true; app.innerHTML = progressHTML(S.own, S.names, me, wins, S.faces, S.cols) + '<button id="bk">رجوع</button>'; $('#bk').onclick = () => { prog = false; drawBoard(); }; };
    document.querySelectorAll('.tile.can').forEach(c => c.onclick = () => { sk.emit('pick', +c.dataset.i); pick = null; msg = ''; });
  }
  function drawDuel() {
    mySide = D.sides.indexOf(me);
    if (curId != D.id || !$('#c0')) {
      curId = D.id; stopRec();
      app.innerHTML = `<div class="top"><span>فئة: ${esc(D.cat)}</span><span>${mySide < 0 ? '👀 مشاهدة' : 'مبارزة'}</span></div>
      <div class="duel"><div>${fimg(D.faces[0], 'pf')}${esc(D.names[0])}<div class="clock" id="c0"></div></div><div>${fimg(D.faces[1], 'pf')}${esc(D.names[1])}<div class="clock" id="c1"></div></div></div>
      <div class="pic" id="pic"></div><div class="msg" id="fl"></div>
      ${mySide < 0 ? '' : '<div class="mic" id="mic">🎙️</div><input id="tx" placeholder="اكتب الإجابة (احتياطي)" style="display:none"><button class="r" id="ps">تخطي (−3 ثوانٍ) — أو قل «باس»</button>'}`;
      if (mySide >= 0) { $('#ps').onclick = () => sk.emit('pass'); startRec(); }
    }
    [0, 1].forEach(i => { const e = $('#c' + i); e.textContent = D.t[i].toFixed(1); e.className = 'clock' + (D.turn == i ? ' on' : '') + (D.t[i] < 10 ? ' low' : ''); });
    const pc = $('#pic'); if (pc.dataset.s != D.item) { pc.dataset.s = D.item; pulse('pic', 'pp'); pc.innerHTML = isImg(D.item) ? `<img src="${esc(D.item)}" alt="">` : D.item; }
    $('#fl').textContent = D.flash; $('#fl').style.color = /الإجابة الصحيحة/.test(D.flash) ? 'var(--gold)' : ''; const m = $('#mic'); if (m) m.className = 'mic' + (D.turn == mySide ? ' on' : '');
  }
  function showTx() { const x = $('#tx'); if (!x) return; x.style.display = 'block'; x.onkeydown = e => { if (e.key == 'Enter') { sk.emit('ans', [x.value]); x.value = ''; } }; }
  function startRec() {
    if (!SR) return showTx();
    rec = new SR(); rec.lang = 'ar-SA'; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 3;
    const PASSW = ['باس', 'pass', 'تخطي', 'تخطى', 'سكيب', 'skip'], isPass = x => { const k = x.trim().toLowerCase().split(/\s+/); return k.length <= 2 && k.every(a => PASSW.includes(a)); };
    rec.onresult = e => {
      if (!D || D.turn != mySide) return; const t = [];
      for (let r = e.resultIndex; r < e.results.length; r++) for (let a = 0; a < e.results[r].length; a++) t.push(e.results[r][a].transcript);
      if (t.some(isPass)) { if (Date.now() - lastPass > 1500) { lastPass = Date.now(); sk.emit('pass'); } return; }   // قول «باس» = تخطٍّ بالصوت
      sk.emit('ans', t); };
    rec.onerror = e => { if (e.error == 'not-allowed' || e.error == 'service-not-allowed') { const f = $('#fl'); if (f) f.textContent = 'اسمح باستخدام المايكروفون'; showTx(); } };
    const me_ = rec; rec.onend = () => { if (D && rec === me_) setTimeout(() => { try { me_.start(); } catch (e) {} }, 150); };
    try { rec.start(); } catch (e) {}
  }
  function stopRec() { try { if (rec) { rec.onend = null; rec.abort(); } } catch (e) {} rec = null; }
  return { open };
})();
