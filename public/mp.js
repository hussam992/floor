// عميل وضع الأصدقاء (يعمل فقط عندما تُخدَّم الصفحة من server.js)
window.MP = (() => {
  let sentFace = false, myFace = -1, fx = {}, prog = false, wins = 0, myCat = -1, sk, me = -1, S = null, L = null, D = null, rec = null, pick = null, msg = '', curId = 0, mySide = -1;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const isImg = u => /^(img\/|https?:)/.test(u);
  const saved = () => { try { return localStorage.getItem('fl_name') || ''; } catch (e) { return ''; } };
  function connect(cb) {
    const go = () => { if (!sk) { sk = io({reconnection:true,reconnectionAttempts:Infinity,reconnectionDelay:500,reconnectionDelayMax:3000,timeout:10000}); bind(); } cb(); };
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
    $('#mk').onclick = () => warmMic() || connect(() => sk.emit('create', nm()));
    $('#jn').onclick = () => warmMic() || connect(() => sk.emit('join', { code: $('#cd').value.trim(), name: nm() }));
    $('#bk').onclick = () => menu();
  }
  function netStatus(text,ok=false){let e=document.getElementById('net-status');if(!e){e=document.createElement('div');e.id='net-status';e.setAttribute('role','status');document.body.appendChild(e);}e.textContent=text;e.className=ok?'online':'offline';clearTimeout(netStatus.timer);if(ok)netStatus.timer=setTimeout(()=>e.remove(),2200);}
  function bind() {
    sk.on('err', m => { const e = $('#er'); if (e) e.textContent = m; });
    sk.on('lobby', d => { L = d; if (!sentFace && myFace >= 0) { sentFace = true; sk.emit('face', myFace); } drawLobby(); });
    sk.on('catphase', d => { stopTest(); drawCats(d); });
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
    sk.on('duelEnd', d => { D = null; window.floorToast(d.text);  if (d.winner == me) { wins++; FX.win(); confetti(); } else if (d.loser == me) { FX.lose(); shake(); } stopRec(); pick = null; msg = d.text; });
    sk.on('ok', () => { skip = { idx: lastRes.idx, len: lastRes.len }; });
    sk.on('over', d => { stopRec(); if (S && d.winner == S.names[me]) { FX.win(); confetti(); } app.innerHTML = `<h1>${d.winner == (S && S.names[me]) ? '🏆 أنت البطل!' : '🏆 البطل: ' + esc(d.winner)}</h1>${fimg(d.face, 'pf')}${d.reason == 'limit' ? `<div class="msg" style="font-size:14px">انتهت المبارزات (${d.max}) — الفوز لصاحب أكثر المربعات: ${d.squares}${d.tie ? ' (تعادل في المربعات فحُسم بعدد الانتصارات/القرعة)' : ''}</div>` : ''}${S ? progressHTML(S.own, S.names, me, wins, S.faces, S.cols) : ''}<button class="y" id="ag">القائمة الرئيسية</button>`; $('#ag').onclick = () => {sk.disconnect();sk=null;menu();}; });
    sk.on('disconnect', () => {stopRec();activeQuestion=null;netStatus('انقطع الاتصال — نحاول الاستعادة…');});
    sk.on('connect',()=>{netStatus('متصل',true);if(!sk.recovered && (L||S||D)){L=S=D=pick=null;prog=false;menu('تعذر استعادة الجلسة، انضم مجدداً');} });
    sk.io.on('reconnect_attempt',()=>netStatus('جارٍ إعادة الاتصال…')); 
  }
const PER = { 2: 10, 3: 6, 4: 5, 5: 4, 6: 3, 7: 2, 8: 2, 9: 2, 10: 2 }, perOf = n => PER[n] || 1;
  function drawLobby() {
    const host = sk.id == L.host, n = L.players.length, k = perOf(n), N = n * k;
    app.innerHTML = `<h1 style="font-size:28px">غرفة الأصدقاء</h1>
    <div class="top"><span>رمز الغرفة</span><b style="font-size:30px;letter-spacing:6px">${L.code}</b></div>
    <div class="top" style="flex-direction:column;align-items:stretch;gap:6px">${L.players.map((p, i) => `<div>${i ? '👤' : '👑'} ${fimg(p.face, 'pfs')}${esc(p.name)}</div>`).join('')}</div>
    <p class="sub" style="font-size:13px;margin:0">اللاعبون: ${n} / 20 (الحد الأدنى 2) — الجميع لاعبون حقيقيون بلا كمبيوتر.<br>${n >= 2 ? `اللوحة: ${N} مربعاً · لكل لاعب ${k} ${k > 2 ? 'مربعات' : k == 2 ? 'مربعان' : 'مربع'}` : 'بانتظار لاعب واحد على الأقل...'}</p>
    <div class="sub" style="margin:0">اختر شخصيتك:</div>
    <div class="chars">${CH.map((c, i) => `<div class="ch ${myFace === i ? 'sel' : ''} ${L.players.some(p => p.face === i) && myFace !== i ? 'off' : ''}" data-f="${i}">${fimg(i)}</div>`).join('')}</div>
    <div class="sub" style="margin:0">🎙️ اللهجة واختبار المايك:</div>
    <select id="lng" style="font:inherit;padding:10px;border-radius:12px;background:#0008;color:#fff;border:1px solid var(--line)">${DIALECTS.map(([c, n]) => `<option value="${c}" ${getLang() == c ? 'selected' : ''}>${n}</option>`).join('')}</select>
    <button id="mt2">${testOn ? '⏹ إيقاف الاختبار' : '🎤 جرّب المايك (قل: فيل)'}</button>
    <div class="msg" id="mtst" style="font-size:12px;min-height:16px">${testOn ? '🎙️ أستمع...' : ''}</div><div class="msg" id="mth" style="font-size:16px;min-height:22px"></div>
    ${host ? `<button class="g" id="go" ${n >= 2 ? '' : 'disabled'}>▶ ابدأ اللعبة</button>` : '<div class="msg">بانتظار المضيف...</div>'}`;
    if (host && n >= 2) $('#go').onclick = () => sk.emit('start');
    document.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { myFace = +b.dataset.f; sk.emit('face', myFace); });
    $('#lng').onchange = e => { setLang(e.target.value); if (testOn) { stopTest(); startTest(); } };
    $('#mt2').onclick = () => { if (testOn) { stopTest(); $('#mt2').textContent = '🎤 جرّب المايك (قل: فيل)'; setSt('mtst', '', 'ok'); } else { startTest(); $('#mt2').textContent = '⏹ إيقاف الاختبار'; } };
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
    app.innerHTML = `<div class="top"><span>🏆 ${S.left} · ⚔️ ${S.duels}/${S.max}</span><span>${out ? '👀 تشاهد' : `مربعاتك: ${S.own.filter(o => o == me).length}`}</span></div>
    ${arena(S.own, S.cat, S.names, me, i => can.has(i), S.faces, S.cols, S.home)}
    <div class="msg">${esc(msg)}</div><button id="pg">📊 تقدمك</button>`;
    $('#pg').onclick = () => { prog = true; app.innerHTML = progressHTML(S.own, S.names, me, wins, S.faces, S.cols) + '<button id="bk">رجوع</button>'; $('#bk').onclick = () => { prog = false; drawBoard(); }; };
    document.querySelectorAll('.tile.can').forEach(c => c.onclick = () => { sk.emit('pick', +c.dataset.i); pick = null; msg = ''; });
  }
  let activeQuestion=null;
  function drawDuel() {
    mySide = D.sides.indexOf(me);
    if (curId != D.id || !$('#c0')) {
      curId = D.id; stopRec(); activeQuestion=null;
      app.innerHTML = `<div class="top"><span>فئة: ${esc(D.cat)}</span><span>${mySide < 0 ? '👀 مشاهدة' : 'مبارزة'}</span></div>
      <div class="duel"><div>${fimg(D.faces[0], 'pf')}${esc(D.names[0])}<div class="clock" id="c0"></div></div><div>${fimg(D.faces[1], 'pf')}${esc(D.names[1])}<div class="clock" id="c1"></div></div></div>
      <div class="pic" id="pic"></div><div class="msg" id="fl"></div>
      ${mySide < 0 ? '' : '<div class="mic" id="mic">🎙️</div><div class="msg" id="mst" style="font-size:12px;min-height:16px"></div><div class="msg" id="heard" style="font-size:14px;min-height:20px;opacity:.9"></div><input id="tx" placeholder="اكتب الإجابة (احتياطي)" style="display:none"><button class="r" id="ps">تخطي (−3 ثوانٍ) — أو قل «باس»</button>'}`;
      if (mySide >= 0) { $('#ps').onclick = () => sk.emit('pass', D.qid); showTx(); }
    }
    if(D.turn===mySide && D.qid!==activeQuestion){stopRec();activeQuestion=D.qid;startRec();} else if(D.turn!==mySide){stopRec();activeQuestion=null;}
    [0, 1].forEach(i => { const e = $('#c' + i); e.textContent = D.t[i].toFixed(1); e.className = 'clock' + (D.turn == i ? ' on' : '') + (D.t[i] < 10 ? ' low' : ''); });
    const pc = $('#pic'); if (pc.dataset.s != D.item) { pc.dataset.s = D.item; pulse('pic', 'pp'); pc.innerHTML = isImg(D.item) ? `<img src="${esc(D.item)}" alt="">` : D.item; }
    $('#fl').textContent = D.flash; $('#fl').style.color = /الإجابة الصحيحة/.test(D.flash) ? 'var(--gold)' : ''; const m = $('#mic'); if (m) m.className = 'mic' + (D.turn == mySide ? ' on' : '');
  }
  function showTx() { const x = $('#tx'); if (!x) return; x.style.display = 'block'; x.onkeydown = e => { if (e.key == 'Enter') { sk.emit('ans', {qid:D.qid,txts:[x.value]}); x.value = ''; } }; }
  // ===== محرك الصوت: إعادة تشغيل سريعة، بلا قطع بين الصور، لهجات، وتشخيص لما يسمعه المايك =====
  const DIALECTS = [['ar-SA', 'فصحى / خليجي (السعودية)'], ['ar-AE', 'إماراتي'], ['ar-KW', 'كويتي'], ['ar-QA', 'قطري'], ['ar-JO', 'شامي — أردني'], ['ar-PS', 'شامي — فلسطيني'], ['ar-LB', 'شامي — لبناني'], ['ar-SY', 'شامي — سوري'], ['ar-EG', 'مصري'], ['ar-IQ', 'عراقي'], ['ar-YE', 'يمني'], ['ar-SD', 'سوداني'], ['ar-LY', 'ليبي'], ['ar-TN', 'تونسي'], ['ar-DZ', 'جزائري'], ['ar-MA', 'مغربي']];
  const getLang = () => { try { return localStorage.getItem('fl_lang') || 'ar-SA'; } catch (e) { return 'ar-SA'; } };
  const setLang = l => { try { localStorage.setItem('fl_lang', l); } catch (e) {} };
  const warmMic = () => { try { navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(s => s.getTracks().forEach(t => t.stop())).catch(() => {}); } catch (e) {} };
  let lastRes = { idx: -1, len: 0 }, skip = { idx: -1, len: 0 }, testRec = null, testOn = false;
  function makeRec(h) {
    const r = new SR(); r.lang = getLang(); r.continuous = true; r.interimResults = true; r.maxAlternatives = 10; let alive = true;
    r.onstart = () => { window.floorListening=true; skip = { idx: -1, len: 0 }; lastRes = { idx: -1, len: 0 }; h.status('🎙️ أستمع...', 'ok'); };
    r.onresult = e => {
      const out = [];
      for (let i = e.resultIndex; i < e.results.length; i++) { const alts = []; for (let a = 0; a < e.results[i].length; a++) alts.push(e.results[i][a].transcript); out.push({ idx: i, alts, final: e.results[i].isFinal }); lastRes = { idx: i, len: alts[0].length }; }
      if (out.length) h.text(out);
    };
    r.onerror = e => {
      if (e.error == 'network') { alive=false; if(h.fatal)h.fatal(); h.status('⚠️ مشكلة اتصال بالإنترنت — خدمة الصوت لا تصل', 'err'); }
      else if (e.error == 'not-allowed' || e.error == 'service-not-allowed') { alive = false; h.status('🚫 المايك غير مسموح — فعّله من إعدادات المتصفح للموقع', 'err'); if (h.fatal) h.fatal(); }
      else if (e.error == 'audio-capture') h.status('⚠️ لا يوجد مايكروفون متاح', 'err');
      else if (e.error == 'language-not-supported') h.status('⚠️ اللهجة غير مدعومة في متصفحك، اختر «فصحى / خليجي»', 'err');
    };
    r.onend = () => { window.floorListening=false; if (alive) setTimeout(() => { if(!alive)return; try { r.start(); } catch (e) {} }, 300); };   // إعادة تشغيل فورية إن أنهى المتصفح الجلسة
    r.kill = () => { window.floorListening=false; alive = false; r.onend = null; try { r.abort(); } catch (e) {} };
    try { r.start(); } catch (e) {}
    return r;
  }
  const setSt = (id, m, k) => { const e = document.getElementById(id); if (e) { e.textContent = m; e.style.color = k == 'err' ? 'var(--red)' : 'var(--green)'; } };
  function startTest() {
    if (!SR) { setSt('mtst', 'متصفحك لا يدعم التعرف على الصوت — استخدم Chrome', 'err'); return; }
    testOn = true; warmMic();
    testRec = makeRec({ status: (m, k) => setSt('mtst', m, k), text: out => { const e = document.getElementById('mth'); if (e) e.textContent = 'سمعتُ: «' + out[out.length - 1].alts[0] + '»'; } });
  }
  function stopTest() { testOn = false; if (testRec) { testRec.kill(); testRec = null; } }
  const PASSW = ['باس', 'pass', 'تخطي', 'تخطى', 'سكيب', 'skip', 'التالي', 'next'], isPass = x => { const k = x.trim().toLowerCase().replace(/[\u064B-\u0652]/g, '').split(/\s+/); return k.length <= 2 && k.every(a => PASSW.includes(a)); };
  function startRec() {
    stopTest(); if (!SR) return showTx();
    const question=D.qid; let lastKey = '', lastSend = 0;
    rec = makeRec({
      status: (m, k) => setSt('mst', m, k), fatal: showTx,
      text: out => {
        if (!D || mySide < 0 || D.turn!==mySide || D.qid!==question) return;
        const he = document.getElementById('heard'); if (he) he.textContent = 'سمعتُ: «' + out[out.length - 1].alts[0] + '»';
        let all = [];
        for (const o of out) {
          let alts = o.alts; if (o.idx < skip.idx) continue;
          if (o.idx == skip.idx) alts = alts.map(t => t.slice(skip.len)).filter(t => t.trim().length > 0);   // تجاهل ما قيل سابقاً في نفس الجملة
          if (o.final && alts.length && isPass(alts[0])) { if (Date.now() - lastPass > 1500) { lastPass = Date.now(); skip = { idx: o.idx, len: o.alts[0].length }; sk.emit('pass', D.qid); } return; }
          all = all.concat(alts);
        }
        if (!all.length) return; const key = all.join('|'); if (key == lastKey && Date.now() - lastSend < 400) return;
        lastKey = key; lastSend = Date.now(); sk.emit('ans', {qid:question,txts:all.slice(0, 14)});
      } });
  }
  function stopRec() { if (rec) { rec.kill(); rec = null; } }
  return { open };
})();
