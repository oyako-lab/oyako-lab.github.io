/* 遊びの再生の仕組み：content.json（中身の設計役）を読んで動かす
   - 遊び（game）は steps の並び。手（step）の種類：choose / place / flash / board / record / parentcheck / split / shop / talk
   - 遊びごとの細かい決まり（data の使い方）は DRIVERS に1つずつ。知らない遊びは generic が steps をそのまま再生
   - ×は出さない。間違いは ヒント → もう一度 → 2回目は一緒に答えを見て次へ（記録に残さない）
   - 親の判定は「おとな」ボタン → 小さな2択（関門なし）。子どもが偶然押しにくい2段の形 */
(function(){
const BLD = ['kangaeru','okane','kotoba','kazu'];
const esc = s => String(s==null?'':s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const wait = ms => new Promise(r=>setTimeout(r,ms));
const rnd = a => a[Math.floor(Math.random()*a.length)];
const shuffle = a => { a = a.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
const efile = n => String(n||'').toLowerCase().replace(/[^a-z0-9]/g,'') + '.png';
const imgOk = Store.IMG_OK;
/* ◯◯ / ◯ を順に埋める */
const fill = (s, ...v) => { let i = 0; return String(s||'').replace(/◯◯|◯/g, m => (i < v.length ? String(v[i++]) : m)); };

/* ---- 絵（Pic）：{emoji, img, label, dots, num, coins, text, count} ---- */
const DOTPOS = {
  1:[[50,50]], 2:[[28,28],[72,72]], 3:[[24,24],[50,50],[76,76]], 4:[[28,28],[72,28],[28,72],[72,72]],
  5:[[26,26],[74,26],[50,50],[26,74],[74,74]], 6:[[30,22],[70,22],[30,50],[70,50],[30,78],[70,78]]
};
function dotsHTML(n, cls=''){
  n = Math.max(1, Math.min(10, n|0));
  let pos = DOTPOS[n];
  if(!pos){ pos = []; for(let i=0;i<n;i++){ pos.push([12+(i%5)*19, i<5?30:70]); } }
  return `<div class="dots ${cls}" data-n="${n}">${pos.map(([x,y])=>`<i style="left:${x}%;top:${y}%"></i>`).join('')}</div>`;
}
const srcOf = p => p.img && imgOk(p.img) ? p.img : p.emoji ? efile(p.emoji) : null;
function picHTML(p, size=110){
  if(!p) return '';
  let inner = '';
  const src = srcOf(p);
  if(p.dots) inner = dotsHTML(p.dots);
  else if(p.num!=null) inner = `<div class="pnum">${esc(p.num)}</div>`;
  else if(p.coins){ const n = Math.max(1, Math.min(10, p.coins|0)); inner = `<div class="coinrow">${'<i class="c100 mini"></i>'.repeat(n)}</div>`; }
  else if(src && p.count){ const n = Math.max(1, Math.min(10, p.count|0)); const s = n>6? 44 : n>3 ? 54 : 70; inner = `<div class="multi">${`<img src="img/${src}" style="width:${s}px" alt="${esc(p.label||'')}">`.repeat(n)}</div>`; }
  else if(src) inner = `<img class="pimg" src="img/${src}" style="width:${Math.min(128,size)}px" alt="${esc(p.label||'')}">`;
  else if(p.text) inner = `<div class="ptext">${esc(p.text)}</div>`;
  const lab = p.label && !p.noLabel ? `<div class="plabel">${esc(p.label)}</div>` : '';
  const nm = p.label || p.text || '';
  return `<div class="pic"${nm ? ` data-name="${esc(nm)}"` : ''}>${inner}${lab}</div>`;
}
/* 絵が無い時は名前の札にする（CSP でインラインの onerror は使わない） */
document.addEventListener('error', e=>{
  const t = e.target;
  if(t && t.tagName==='IMG' && !t.dataset.fb){ t.dataset.fb = 1; const s = document.createElement('span'); s.className = 'imgfb'; s.textContent = t.alt || '？'; s.style.width = t.style.width; t.replaceWith(s); }
}, true);

/* ---- かなの決まり（しりとり・よめたら） ---- */
const SMALL = {'ぁ':'あ','ぃ':'い','ぅ':'う','ぇ':'え','ぉ':'お','ゃ':'や','ゅ':'ゆ','ょ':'よ','っ':'つ','ゎ':'わ'};
const VOWEL = {}; ['あかさたなはまやらわがざだばぱ','いきしちにひみりぎじぢびぴ','うくすつぬふむゆるぐずづぶぷ','えけせてねへめれげぜでべぺ','おこそとのほもよろをごぞどぼぽ'].forEach((r,i)=>[...r].forEach(ch=>VOWEL[ch]='あいうえお'[i]));
const kanaFirst = w => { const c = [...w][0]; return SMALL[c]||c; };
const kanaLast = w => { const a = [...w]; let c = a[a.length-1], i = a.length-1; while(c==='ー' && i>0){ i--; c = VOWEL[SMALL[a[i]]||a[i]] || a[i]; } return SMALL[c]||c; };
const kataToHira = s => s.replace(/[ァ-ヶ]/g, ch=>String.fromCharCode(ch.charCodeAt(0)-0x60));

/* ---- 中身の読み込み ---- */
function normalize(raw){
  const out = [];
  const bl = raw && Array.isArray(raw.buildings) ? raw.buildings : [];
  for(const b of bl) for(const g of (b.games||[])){
    if(!g || !BLD.includes(g.building||b.id)) continue;
    out.push(Object.assign({}, g, {building: g.building||b.id, id: String(g.id).slice(0,60), name: String(g.name||g.id).slice(0,40), say: g.say||{}, data: g.data||{}, steps: Array.isArray(g.steps)?g.steps:[]}));
  }
  return out;
}

const Play = window.Play = {
  games: [], source: '', meta: null,
  esc, el, wait, rnd, shuffle, fill, efile, picHTML, dotsHTML, kanaFirst, kanaLast,
  async load(){
    for(const url of ['content.json']){ // 外の場所は読まない。無ければ content_embed.js
      try {
        const r = await fetch(url, {cache:'no-store'});
        if(!r.ok) continue;
        const j = await r.json(); const g = normalize(j);
        if(g.length){ this.games = g; this.source = url; this.meta = j.common||null; return; }
      } catch(e){}
    }
    this.games = normalize(window.CONTENT_EMBED); this.source = 'embed'; this.meta = (window.CONTENT_EMBED||{}).common||null;
  },
  game(id){ return this.games.find(g=>g.id===id); },
  /* 出す条件（showIf） */
  available(g){
    if(g.id==='okane.wakeru' || g.type==='split') return !!Money.pending();
    return true;
  },
  /* 建物ごとに、しばらくやっていない物から n 個。分ける本番がある週は必ずそれを先に */
  pick(b, n, exclude=[]){
    const st = Store.state.played;
    let c = this.games.filter(g=>g.building===b && this.available(g) && !exclude.includes(g.id));
    const first = c.filter(g=>g.type==='split');
    c = shuffle(c.filter(g=>g.type!=='split')).sort((x,y)=>{ const px=st[x.id]||{n:0,last:''}, py=st[y.id]||{n:0,last:''}; return (px.last||'').localeCompare(py.last||'') || px.n-py.n; });
    return [...first, ...c].slice(0, n).map(g=>g.id);
  },
  async run(g, ui, budgetSec){
    const age = Store.state.settings.age;
    const t0 = Date.now(), lim = Math.min(budgetSec||180, g.durationSec ? Math.max(g.durationSec, 120) : 180, 180) * 1000;
    const c = {
      g, ui, age, a3: age<=3, d: g.data||{},
      s: (k, ...v) => fill((g.say||{})[k] || '', ...v),
      timeUp: () => Date.now() - t0 > lim,
      album: (o) => { Store.state.album.push(Object.assign({id:Store.uid(), date:Store.ymd(), kind:g.id, title:g.name, emojis:[], labels:[], recs:[]}, o)); if(Store.state.album.length>200) Store.state.album.shift(); }
    };
    const f = DRIVERS[g.id] || generic;
    const r = await f(c);
    ui.clear();
    return r || {res:'やった'};
  }
};

/* ================= 手（step）の部品 ================= */

/* はなす（talk）：たねぴよが話して「つぎ」 */
async function talk(c, text, o={}){
  c.ui.say(text, o.voice);
  let card = null;
  if(o.show){ card = el(`<div class="card qshow ${o.big?'big':''}" style="top:${o.top||150}px">${picHTML(o.show, 128)}</div>`); c.ui.area.appendChild(card); K.restart(card,'k-pop'); }
  if(o.node){ c.ui.area.appendChild(o.node); K.restart(o.node,'k-pop'); }
  // 絵の無い話は、空にしない：建物の色のメダルを出す（ご褒美が見える）
  if(!o.show && !o.node && !o.bare){
    const b = c.g.building, icon = b==='okane' ? '<div class="c100"></div>' : `<img src="img/${(Screens.BINFO[b]||{}).icon||'glowingstar.png'}" alt="">`;
    card = el(`<div class="medal"><div class="md-in">${icon}</div><img class="md-st s1" src="img/glowingstar.png" alt=""><img class="md-st s2" src="img/sparkles.png" alt=""></div>`);
    c.ui.area.appendChild(card); const p = K.center(card); K.sparkle(p.x, p.y, {n:14, dist:130});
  }
  if(o.ms) await wait(o.ms); else await c.ui.waitNext(o.next||S.next_short);
  if(!o.keep){ card && card.remove(); o.node && o.node.remove(); }
  return card;
}

/* えらぶ（choose）。answer：id / null（どれでも正解）/ 関数 */
async function choose(c, o){
  const ui = c.ui;
  if(o.text!==undefined) ui.say(o.text, o.voice);
  let items = o.items.slice(0, c.a3 ? 3 : 4);
  const n = items.length, w = o.w || (n>=4 ? 190 : 210), h = o.h || (w-10), gap = 26, total = n*w + (n-1)*gap;
  const top = o.top ?? 300;
  const wrap = el(`<div class="opts" style="left:${512-total/2}px;top:${top}px;width:${total}px;height:${h}px"></div>`);
  items.forEach(it=>{ const b = el(`<button class="card opt" style="width:${w}px;height:${h}px">${o.render ? o.render(it) : picHTML(it, 110)}</button>`); b._it = it; wrap.appendChild(b); });
  ui.area.appendChild(wrap); K.restart(wrap,'k-pop');
  [...wrap.children].forEach(b=>{ b.dataset.ok = (o.answer==null || (typeof o.answer==='function' ? o.answer(b._it) : b._it.id===o.answer)) ? 1 : 0; });
  let extraBtn = null;
  if(o.extra){ extraBtn = el(`<button class="pillbtn" style="left:${512-130}px;top:${top+h+18}px">${o.extra.emoji?`<img src="img/${efile(o.extra.emoji)}" alt="">`:''}<span>${esc(o.extra.label)}</span></button>`); ui.area.appendChild(extraBtn); }
  const isOk = it => o.answer==null ? true : typeof o.answer==='function' ? o.answer(it) : it.id===o.answer;
  let misses = 0;
  const r = await new Promise(res=>{
    const cards = [...wrap.children];
    const good = async(btn, it, how)=>{
      wrap.dataset.lock = 1;
      btn.classList.add('right'); cards.forEach(x=>{ if(x!==btn) x.classList.add('dim'); x.classList.remove('glowhint'); });
      K.purun(btn); const p = K.center(btn); K.sparkle(p.x, p.y, {n:12, dist:90});
      ui.happy();
      // すぐ答えた時に「じっくり」「さいごまで」と言わない（状況に合うほめ言葉だけ）
      if(how!=='together' && !o.silent) ui.say(o.praise ? o.praise(it) : rnd(S.praise.filter(p=>!/じっくり|さいごまで/.test(p))));
      await wait(o.holdMs ?? 1300);
      res({item:it, how, misses});
    };
    cards.forEach(b=>K.tap(b, async()=>{
      if(wrap.dataset.lock) return;
      const it = b._it;
      if(isOk(it)) return good(b, it, o.answer==null ? 'free' : misses ? 'retry' : 'ok');
      misses++;
      K.restart(b,'wig');
      if(misses===1){ ui.hint(o.hint || rnd(S.try_again)); o.onMiss && o.onMiss(1); return; }
      // 2回目：いっしょに答えを見る（記録に残さない）
      wrap.dataset.lock = 1;
      const okb = cards.find(x=>isOk(x._it));
      if(o.onMiss) await o.onMiss(2);
      if(okb){ okb.classList.add('glowhint'); ui.say(o.together ? o.together(okb._it) : S.together); await wait(2200); }
      delete wrap.dataset.lock;
      good(okb||b, (okb||b)._it, 'together');
    }));
    if(extraBtn) K.tap(extraBtn, ()=>{ if(wrap.dataset.lock) return; wrap.dataset.lock = 1; K.purun(extraBtn); res({item:Object.assign({id:'extra'}, o.extra), how:'free', misses}); });
  });
  wrap.remove(); extraBtn && extraBtn.remove();
  return r;
}

/* 親の帯（読むだけ・押す物なし）：右下の白い札 */
function note(c, text){
  if(!text) return null;
  const n = el(`<div class="adultnote"><b>おとなへ</b>${esc(text)}</div>`);
  c.ui.area.appendChild(n); return n;
}

/* 親の判定：「おとな」ボタン → 小さな2択（関門なし）。子どもが偶然押しにくい2段。時間では閉じない
   o.later：子どもが押せる大きい「あとで」も出す（親がいない時に止まらない。fix_list A2） */
function judge(c, o){
  const ui = c.ui;
  const btn = el(`<button class="judgebtn"><span><img src="img/locked.png" alt="">おとな</span></button>`);
  ui.area.appendChild(btn);
  let done = false, panel = null, resolve, later = null;
  const p = new Promise(r=>resolve=r);
  const close = () => { panel && panel.remove(); panel = null; };
  const finish = v => { if(done) return; done = true; close(); btn.remove(); later && later.remove(); resolve(v); };
  K.tap(btn, ()=>{
    if(panel){ close(); return; }
    panel = el(`<div class="judgepanel"><div class="jp-h"><img src="img/locked.png" alt="">${esc(S.judge_head)}</div><div class="jp-t">${esc(o.prompt||'お子さんの答えを聞いてから選びます')}</div><div class="jp-b">${o.buttons.map((b,i)=>`<button class="jbtn ${i?'sub':''}" data-i="${i}">${esc(b)}</button>`).join('')}</div><button class="jp-x">とじる</button></div>`);
    ui.area.appendChild(panel); K.restart(panel,'k-pop');
    panel.querySelectorAll('.jbtn').forEach(b=>b.addEventListener('click', ()=>finish(+b.dataset.i)));
    panel.querySelector('.jp-x').addEventListener('click', close);
  });
  if(o.later){
    later = el(`<button class="btn-c ibtn laterbtn"><img src="img/hourglassnotdone.png" alt=""><span class="tt y" style="color:#fff">${esc(S.later_btn)}</span></button>`);
    ui.area.appendChild(later); K.restart(later,'k-pop');
    K.tap(later, ()=>{ K.purun(later); finish(o.later); });
  }
  return {promise:p, cancel(){ finish(-1); }, btn};
}

/* 親の50音表（しりとりの最後の音）。大人だけが使う */
function kanaGrid(c, prompt){
  const rows = ['あいうえお','かきくけこ','さしすせそ','たちつてと','なにぬねの','はひふへほ','まみむめも','や　ゆ　よ','らりるれろ','わ　　　を','ん　　　　'];
  const daku = {'か':'が','き':'ぎ','く':'ぐ','け':'げ','こ':'ご','さ':'ざ','し':'じ','す':'ず','せ':'ぜ','そ':'ぞ','た':'だ','ち':'ぢ','つ':'づ','て':'で','と':'ど','は':'ば','ひ':'び','ふ':'ぶ','へ':'べ','ほ':'ぼ'};
  const han = {'は':'ぱ','ひ':'ぴ','ふ':'ぷ','へ':'ぺ','ほ':'ぽ'};
  return new Promise(res=>{
    let mode = '';
    const m = el(`<div class="kanamodal"><div class="km-t">${esc(prompt||'お子さんが言った言葉の、最後の音を選びます')}</div><div class="km-g"></div><div class="km-m"><button data-m="">清音</button><button data-m="d">゛（濁音）</button><button data-m="h">゜（半濁音）</button></div></div>`);
    const g = m.querySelector('.km-g');
    const draw = () => {
      g.innerHTML = '';
      rows.forEach((row, ci)=>{ const colEl = el('<div class="km-c"></div>'); [...row].forEach(ch=>{ let k = ch==='　' ? '' : ch; if(mode==='d') k = daku[k]||''; if(mode==='h') k = han[k]||''; colEl.appendChild(el(k ? `<button class="km-k">${k}</button>` : '<i class="km-k off"></i>')); }); g.appendChild(colEl); });
      g.querySelectorAll('button.km-k').forEach(b=>b.addEventListener('click', ()=>{ m.remove(); res(b.textContent); }));
      m.querySelectorAll('.km-m button').forEach(b=>b.classList.toggle('on', b.dataset.m===mode));
    };
    m.querySelectorAll('.km-m button').forEach(b=>b.addEventListener('click', ()=>{ mode = b.dataset.m; draw(); }));
    draw(); c.ui.area.appendChild(m);
  });
}

/* ろくおん（record）：聞き返すだけ。判定しない */
async function record(c, o){
  const ui = c.ui;
  ui.say(o.text);
  let card = null;
  if(o.show){ card = el(`<div class="card qshow" style="top:140px">${picHTML(o.show, 128)}</div>`); ui.area.appendChild(card); }
  if(o.node) ui.area.appendChild(o.node);
  const nt = note(c, o.parentNote);
  const top = o.show || o.node ? (o.micTop||360) : 260;
  const mic = el(`<button class="micbtn" style="left:432px;top:${top}px"><img src="img/studiomicrophone.png" alt=""></button>`);
  const waves = el(`<div class="waves" style="top:${top+40}px">${'<i></i>'.repeat(7)}<span></span>${'<i></i>'.repeat(7)}</div>`);
  ui.area.appendChild(waves); ui.area.appendChild(mic);
  ui.helper && ui.helper.classList.add('listen');
  const maxSec = Math.max(5, Math.min(90, o.maxSec || 60));
  let recId = null, stream = null, mr = null, timer = null, row = null, late = null;
  const stopTracks = () => { try { stream && stream.getTracks().forEach(t=>t.stop()); } catch(e){} stream = null; };
  const cleanup = () => { clearTimeout(timer); clearTimeout(late); stopTracks(); [mic, waves, row, card, nt].forEach(x=>x&&x.remove()); o.node && !o.keepNode && o.node.remove(); ui.helper && ui.helper.classList.remove('listen'); };
  if(!Rec.can()){
    mic.classList.add('off'); ui.say((o.text||'') + '。 ' + S.rec_nomic);
    await ui.waitNext(S.next_short); cleanup(); return null;
  }
  const nextP = ui.waitNext(o.optional ? (o.skipLabel||S.next_short) : S.next_short, {hidden: !o.optional});
  late = o.optional ? null : setTimeout(()=>{ if(!(mr && mr.state==='recording')) ui.showNext(); }, 12000); // 話さなくても先へ進める
  const startRec = async()=>{
    try {
      V.stop(); ui.hideNext();
      stream = await navigator.mediaDevices.getUserMedia({audio:true});
      const chunks = [];
      mr = new MediaRecorder(stream);
      mr.ondataavailable = e=>{ if(e.data && e.data.size) chunks.push(e.data); };
      mr.onstop = async()=>{
        stopTracks(); mic.classList.remove('on'); waves.classList.remove('on');
        const id = 'r' + Store.uid(); recId = id;
        await Rec.put(id, new Blob(chunks, {type: mr.mimeType || 'audio/webm'}));
        showPlay();
      };
      mr.start(); mic.classList.add('on'); waves.classList.add('on'); c.ui.bubble(S.rec_now);
      timer = setTimeout(()=>{ if(mr && mr.state==='recording') mr.stop(); }, maxSec*1000);
    } catch(e){
      mic.classList.add('off'); ui.say(S.rec_nomic); ui.showNext();
    }
  };
  const showPlay = () => {
    if(row) row.remove();
    waves.classList.add('k-hide');
    row = el(`<div class="recrow" style="top:${top+10}px"><button class="btn-c blue recplay ibtn"><img src="img/speaker.png" alt=""><span class="tt b">${S.rec_listen}</span></button><button class="btn-c recredo ibtn"><img src="img/counterclockwisearrowsbutton.png" alt=""><span class="tt y">${S.rec_redo}</span></button></div>`);
    ui.area.appendChild(row); mic.classList.add('k-hide');
    K.tap(row.querySelector('.recplay'), ()=>{ K.purun(row.querySelector('.recplay')); Rec.play(recId); });
    K.tap(row.querySelector('.recredo'), ()=>{ row.remove(); row = null; mic.classList.remove('k-hide'); waves.classList.remove('k-hide'); startRec(); });
    ui.happy(); ui.say(S.rec_done); ui.showNext();
  };
  K.tap(mic, ()=>{ K.purun(mic); if(mr && mr.state==='recording'){ clearTimeout(timer); mr.stop(); } else startRec(); });
  await nextP;
  if(mr && mr.state==='recording'){ clearTimeout(timer); try { mr.stop(); } catch(e){} await wait(300); }
  cleanup();
  return recId;
}

/* マスを埋める／空の丸を押す（押すと入る・声で数える） */
async function tapSlots(c, o){
  const {cols, n, filled=0, size=96, gap=10, top=180, img} = o;
  const rows = Math.ceil(n/cols), W = cols*size + (cols-1)*gap;
  const g = el(`<div class="slots ${o.cls||''}" style="left:${o.left ?? 512-W/2}px;top:${top}px;width:${W}px;height:${rows*size+(rows-1)*gap}px"></div>`);
  const tag = o.waitOnly ? 'div' : 'button';
  for(let i=0;i<n;i++){ const s = el(`<${tag} class="slot2 ${i<filled?'full':''}" style="left:${(i%cols)*(size+gap)}px;top:${Math.floor(i/cols)*(size+gap)}px;width:${size}px;height:${size}px">${i<filled?o.fullHTML:''}</${tag}>`); g.appendChild(s); }
  c.ui.area.appendChild(g);
  if(o.waitOnly) return g;
  let k = 0, idle = null;
  const empties = () => [...g.children].filter(s=>!s.classList.contains('full'));
  await new Promise(res=>{
    const nudge = () => { clearTimeout(idle); idle = setTimeout(()=>{ const e = empties()[0]; if(e){ e.classList.add('glowhint'); } }, 3500); };
    const fillOne = async s => {
      if(s.classList.contains('full') || s._busy) return;
      s._busy = 1; s.classList.remove('glowhint');
      if(o.from){ const left = o.from.querySelectorAll('.bx img:not(.gone)'); const src = left[0]; if(src) src.classList.add('gone'); await K.fly(el(o.fullHTML.replace('<img ', '<img style="width:70px" ')), K.center(src||o.from), K.center(s), {dur:420, lift:120, s1:1}); }
      s.classList.add('full'); s.innerHTML = o.fullHTML; K.purun(s);
      k++; const cnt = o.countFrom ? o.countFrom + k : k;
      V.say(S.count_words[cnt-1] || String(cnt), {noRepeat:true});
      const p = K.center(s); K.sparkle(p.x, p.y, {n:6, dist:45});
      if(!empties().length){ clearTimeout(idle); setTimeout(res, 650); } else nudge();
    };
    [...g.children].forEach(s=>K.tap(s, ()=>fillOne(s)));
    if(o.from) K.tap(o.from, ()=>{ K.purun(o.from); const e = empties().find(x=>!x._busy); if(e) fillOne(e); });
    nudge();
  });
  return g;
}

/* 押す→押す（物を押す→置き場所を押す）。指で運ぶのも同じ。 ok(piece, target) が false なら戻る */
async function sortInto(c, o){
  const ui = c.ui;
  const pieces = o.pieces, targets = o.targets;
  let sel = null, placed = 0, misses = 0;
  const select = b => { if(sel) sel.classList.remove('sel'); sel = b; targets.forEach(t=>t.classList.toggle('invite', !!b)); if(b) b.classList.add('sel'); };
  return await new Promise(res=>{
    const drop = async(b, t)=>{
      select(null);
      if(o.ok && !o.ok(b, t)){ misses++; K.restart(t,'wig'); ui.hint(o.hint||S.place_wrong); return; }
      b.classList.add('gone');
      const img = b.querySelector('img');
      const g = img ? el(`<img src="${img.getAttribute('src')}" style="width:70px" alt="">`) : el('<div class="c100 mini"></div>');
      const tin = t.querySelector('.tin') || t;
      await K.fly(g, K.center(b), K.center(tin), {dur:480, lift:120, s1:.75});
      o.onPlace && o.onPlace(b, t);
      K.purun(t); placed++;
      if(o.count) V.say(S.count_words[placed-1]||String(placed), {noRepeat:true});
      if(o.done && o.done(placed)) res({placed, misses});
    };
    pieces.forEach(b=>{
      let sx=null, sy, drag=false;
      b.addEventListener('pointerdown', e=>{ if(b.classList.contains('gone')) return; sx=e.clientX; sy=e.clientY; drag=false; try{ b.setPointerCapture(e.pointerId); }catch(_){} });
      b.addEventListener('pointermove', e=>{ if(sx==null) return; const k=K.sc||1, dx=(e.clientX-sx)/k, dy=(e.clientY-sy)/k; if(!drag && Math.hypot(dx,dy)>12){ drag=true; b.classList.add('drag'); select(b); } if(drag) b.style.transform=`translate(${dx}px,${dy}px) scale(1.1)`; });
      b.addEventListener('pointerup', e=>{
        if(sx==null) return; sx=null;
        if(b.classList.contains('gone')) return;
        if(drag){ b.classList.remove('drag'); b.style.transform=''; const hit = targets.find(t=>{const q=t.getBoundingClientRect(); return e.clientX>q.left&&e.clientX<q.right&&e.clientY>q.top&&e.clientY<q.bottom;}); if(hit) drop(b, hit); else select(null); return; }
        if(sel===b){ select(null); return; }
        select(b); K.purun(b);
      });
    });
    targets.forEach(t=>K.tap(t, ()=>{
      if(sel) return drop(sel, t);
      if(o.autoPick){ const b = pieces.find(p=>!p.classList.contains('gone')); if(b) return drop(b, t); }
      K.purun(t); ui.hint(o.pickFirst || S.pick_first);
    }));
    if(o.extra) K.tap(o.extra, ()=>res({placed, misses, extra:true}));
  });
}

/* ================= 遊びごとの決まり ================= */
const DRIVERS = {};

/* ---- かんがえる：きょうの すき ---- */
DRIVERS['kangaeru.suki'] = async c => {
  const d = c.d, cats = c.a3 ? ['asobi','tabemono','hito'] : ['asobi','tabemono','hito','soto'];
  const people = (S.p_people||[]).map(p=>p.name);
  const items = cats.filter(k=>Array.isArray((d.cards||{})[k])).map((k,i)=>{ let x = rnd(d.cards[k]); if(k==='hito' && people.length && !people.includes(x.label)) x = Object.assign({}, x); return Object.assign({id:'c'+i}, x); });
  const st0 = c.g.steps[0]||{};
  c.ui.say(c.s('intro')); await wait(1600);
  const r1 = await choose(c, {text:c.s('q1'), items, answer:null, extra: c.a3 ? null : st0.extra, praise: it => S.free_praise(it.label)});
  const rec = await record(c, {text:c.s('q2'), optional:true, skipLabel:S.next_short, show: r1.item.id==='extra' ? null : r1.item});
  let st = null;
  if(!c.a3 && Array.isArray(d.stickers)){ st = (await choose(c, {text:c.s('q3'), items:d.stickers.map(x=>Object.assign({id:x.id}, x)), answer:null, praise: it=>`${it.label}んだね`})).item; }
  const label = r1.item.id==='extra' ? 'ほかの こと' : r1.item.label;
  Store.state.likes.push({date:Store.ymd(), name:label});
  c.album({emojis:[r1.item.emoji, st&&st.emoji].filter(Boolean), labels:[label, st&&st.label].filter(Boolean), recs:[rec].filter(Boolean)});
  const node = el(`<div class="albumcard">${picHTML(r1.item.id==='extra'?{emoji:'Speech balloon', label}:r1.item, 110)}${st?picHTML(st, 90):''}${rec?'<img class="ac-mic" src="img/studiomicrophone.png" alt="">':''}</div>`);
  await talk(c, c.s('save'), {node});
  return {res:`すき：${label}${st?'／'+st.label:''}`};
};

/* ---- かんがえる：はてなの ほし ---- */
DRIVERS['kangaeru.hatena'] = async c => {
  const today = Store.ymd(), stars = Store.state.stars;
  const prev = stars.filter(s=>s.checked===null && s.date<today).slice(-1)[0];
  if(!c.a3 && prev){
    const subj0 = (c.d.subjects||[]).find(s=>s.label===prev.label);
    c.ui.say(c.s('yesterday'));
    const card = el(`<div class="card qshow big" style="top:170px">${picHTML(subj0||{text:'？', label:prev.label}, 128)}</div>`); c.ui.area.appendChild(card);
    const jb = (c.g.steps[0]||{}).parentButtons || [{label:'調べた'},{label:'まだ'}];
    const i = await judge(c, {buttons: jb.map(b=>b.label), prompt:`前回の「はてな」（${prev.label}）を一緒に調べましたか？`}).promise;
    card.remove();
    prev.checked = i===0 ? 'yes' : 'mada';
    if(i===0){ c.ui.happy(); await record(c, {text:S.hatena_found, optional:true, skipLabel:S.next_short}); }
    else c.ui.say(S.hatena_mada);
  }
  const recent = stars.filter(s=>Money.daysBetween(s.date, today) < 7).map(s=>s.label);
  const pool = (c.d.subjects||[]).filter(s=>!recent.includes(s.label));
  const subj = rnd(pool.length ? pool : (c.d.subjects||[{label:'にじ', emoji:'Rainbow'}]));
  await talk(c, c.s('look'), {show:subj, big:true, top:170});
  const rec = await record(c, {text:c.s('ask'), show:subj, parentNote: subj.parentPrompt});
  stars.push({date:today, label:subj.label, checked:null});
  const sky = el(`<div class="nightsky">${stars.slice(-24).map((s,i)=>`<img class="${i===Math.min(23,stars.length-1)?'newstar':''}" src="img/glowingstar.png" style="left:${30+(i%8)*66}px;top:${20+Math.floor(i/8)*62+(i%2)*14}px" alt="">`).join('')}<div class="sky-n">いままで ${stars.length}こ</div></div>`);
  await talk(c, c.s('star'), {node:sky});
  let rec2 = null;
  if(!c.a3) rec2 = await record(c, {text:c.s('guess'), show:subj, optional:true, skipLabel:(c.g.steps[4]||{}).skipLabel||'あとで'});
  c.album({emojis:[subj.emoji], labels:[subj.label], recs:[rec, rec2].filter(Boolean)});
  await talk(c, c.s('tomorrow'));
  return {res:`はてな：${subj.label}`};
};

/* ---- かんがえる：まだの はこ ---- */
function boxHTML(kind){ return `<div class="mbox ${kind}"><div class="mb-lid"></div><div class="mb-body"><div class="mb-l">${kind==='mada'?'まだ':'できた'}</div><div class="tin"></div></div></div>`; }
DRIVERS['kangaeru.mada'] = async c => {
  const M = Store.state.mada, today = Store.ymd();
  const inMada = Object.keys(M).filter(k=>!M[k].done);
  let res = [];
  if(!c.a3 && inMada.length){
    c.ui.say(c.s('open'));
    const mb = el(`<div class="mrow">${boxHTML('mada')}${boxHTML('dekita')}</div>`); c.ui.area.appendChild(mb);
    const items = inMada.slice(0,4).map(k=>({id:k, label:k, emoji:M[k].emoji}));
    const nextP = c.ui.waitNext(S.next_short);
    const pickP = choose(c, {items, answer:null, top:360, w:170, silent:true, holdMs:300});
    const r = await Promise.race([nextP.then(()=>null), pickP]);
    if(r){
      c.ui.hideNext();
      const i = await judge(c, {buttons:['できたのを見た','もう少し'], prompt:`「${r.item.label}」ができるようになったのを見ましたか？`}).promise;
      if(i===0){
        M[r.item.id].done = true; M[r.item.id].doneAt = today;
        const tin = mb.querySelector('.dekita .tin'); tin.insertAdjacentHTML('beforeend', `<img src="img/${efile(r.item.emoji)}" alt="">`);
        K.purun(mb.querySelector('.dekita')); const p = K.center(tin); K.sparkle(p.x,p.y,{n:16,dist:110}); c.ui.happy();
        mb.remove();
        await record(c, {text:c.s('how'), optional:true, skipLabel:S.next_short, show:r.item});
        res.push(`できた：${r.item.label}`);
      } else { c.ui.say(S.mada_later); await wait(1800); }
    } else { pickP.catch(()=>{}); c.ui.clear(); }
    mb.remove(); c.ui.clear();
  }
  // まだ できないこと、ある？
  const known = Object.keys(M);
  const cards = shuffle((c.d.cards||[]).filter(x=>!known.includes(x.label))).slice(0, c.a3 ? 2 : 3);
  if(cards.length){
    c.ui.say(c.s('put'));
    const w = 200, gap = 26, total = cards.length*w + (cards.length-1)*gap;
    const row = el(`<div class="pool" style="left:${512-total/2}px;top:140px;width:${total}px"></div>`);
    const pcs = cards.map(x=>{ const b = el(`<button class="card mcard" style="width:${w}px">${picHTML(x, 96)}</button>`); b._x = x; row.appendChild(b); return b; });
    const mb = el(`<div class="mrow one">${boxHTML('mada')}</div>`);
    const all = c.a3 ? null : el(`<button class="pillbtn" style="left:700px;top:430px"><img src="img/clappinghands.png" alt=""><span>ぜんぶ できる</span></button>`);
    [row, mb].forEach(x=>c.ui.area.appendChild(x)); all && c.ui.area.appendChild(all);
    const r = await sortInto(c, {pieces:pcs, targets:[mb.querySelector('.mbox')], done:()=>true, extra:all, pickFirst:S.mada_pick,
      onPlace:(b,t)=>{ t.querySelector('.tin').insertAdjacentHTML('beforeend', `<img src="img/${efile(b._x.emoji)}" alt="">`); M[b._x.label] = {title:b._x.label, emoji:b._x.emoji, since:today, done:false, doneAt:null}; res.push(`まだ：${b._x.label}`); }});
    await wait(700);
    row.remove(); mb.remove(); all && all.remove();
    if(r.extra) await talk(c, c.s('try'));
  }
  await talk(c, c.s('meaning'));
  return {res: res.join('／') || 'まだの はこ を みた'};
};

/* ---- おかね：1000えんを わける（本番） ---- */
DRIVERS['okane.wakeru'] = async c => {
  const pend = Money.pending();
  if(!pend) return DRIVERS['okane.atonankai'](c);
  const prev = Money.m.allowances.filter(a=>a.splitAt).slice(-1)[0];
  const st = c.g.steps;
  if(!c.a3 && prev && !prev.feel){
    const r = await choose(c, {text:c.s('lastWeek'), items:(st[0].items||[]).map((x,i)=>Object.assign({id:'f'+i}, x)), answer:null, praise:()=>S.thanks_tell});
    prev.feel = r.item.label; Store.save();
  }
  for(const e of Money.toShow()){ c.ui.say(c.s('interest')); await wait(1200); await Screens.reward(e); }
  const coins = Math.max(1, Math.round(pend.amount/100));
  const counts = await Screens.split({practice:false, coins, boxes: c.a3 ? ['tsukau','tameru'] : null, intro:c.s('intro'), hintTap:c.s('hintTap'), doneSay:c.s('done')});
  if(!counts) return {res:'わける とちゅう'};
  // 「これで きめる」で記録する（親がいなくても消えない。本物の箱は あとで でもよい）
  const a = Money.applySplit(pend.id, counts);
  const shown = c.a3 ? ['tsukau','tameru'] : Store.BOXES;
  // ごほうび：箱が光って並ぶ → ほしい物まで（ここで初めて数を出す）
  const BC = {tsukau:'#FF9600,#FFC15C,#7A3B00', tameru:'#1E9BF0,#5CC8FF,#0A3D6B', fuyasu:'#4CBF1A,#8EE03A,#1F4D0A', wakeru:'#B65CF0,#DDA2FF,#4A1670'};
  const IC = {tsukau:'shoppingbags.png', tameru:'jar.png', fuyasu:'seedling.png', wakeru:'wrappedgift.png'};
  const row = el(`<div class="gotbox ${shown.length<4?'few':''}">${shown.map((b,i)=>{ const [cc,ll,oo] = BC[b].split(','); return `<div class="gb" data-name="${esc(S.box[b])}" style="--c:${cc};--l:${ll};--o:${oo};animation-delay:${(i*.15).toFixed(2)}s"><div class="gb-h">${S.box[b]}</div><img src="img/${IC[b]}" alt=""><div class="coinrow">${'<i class="c100 mini"></i>'.repeat(counts[b]||0)}</div><div class="gb-n">${(counts[b]||0)*100}えん</div></div>`; }).join('')}</div>`);
  c.ui.area.appendChild(row);
  c.ui.happy(); K.confetti({x:512, y:240});
  const goal = Money.m.goal;
  const gv = goal ? Screens.goalView(goal, Money.m.boxes.tameru, (counts.tameru||0)*100, {cls:'after'}) : null;
  c.ui.say(S.split_boxes_say);
  await wait(1600);
  if(gv){ c.ui.area.appendChild(gv.node); K.restart(gv.node,'k-pop'); c.ui.say(gv.voice); }
  await c.ui.waitNext(S.next_short);
  row.remove(); gv && gv.node.remove();
  if(!c.a3) await record(c, {text:c.s('why'), optional:true, skipLabel:(st[4]||{}).skipLabel||S.next_short});
  // 本物の箱は親の画面から（review_security 中-2）。子どもの画面は「あとで」だけ。分け方は もう記録してある
  c.ui.say(c.s('real'));
  const coinNode = el(`<div class="realbox">${shown.filter(b=>counts[b]).map(b=>`<div class="rb" data-name="${esc(S.box[b])}"><div class="rb-h">${S.box[b]}</div><div class="coinrow">${'<i class="c100 mini"></i>'.repeat(counts[b])}</div></div>`).join('')}</div>`);
  c.ui.area.appendChild(coinNode);
  await c.ui.waitNext(S.later_btn);
  coinNode.remove();
  c.ui.happy(); c.ui.say(S.later_say); await wait(1800);
  return {res: 'わけた：' + Store.BOXES.filter(b=>counts[b]).map(b=>`${S.box[b]}${counts[b]*100}`).join('・') + (a ? '' : '（記録できず）')};
};

/* ---- おかね：あと なんかい ねたら ---- */
DRIVERS['okane.atonankai'] = async c => {
  const goal0 = Money.m.goal, sample = (c.d.sampleGoal)||{name:'くまの ぬいぐるみ', price:3000, emoji:'Teddy bear'};
  const practice = !goal0;
  const goal = goal0 ? {name:goal0.name, price:goal0.price, img:goal0.img} : {name:sample.name, price:sample.price, emoji:sample.emoji};
  const saved = practice ? 0 : Money.m.boxes.tameru;
  let total = c.a3 ? 5 : Math.ceil(goal.price/100), filled = c.a3 ? 0 : Math.min(total, Math.floor(saved/100));
  const shownTotal = Math.min(total, 30), shownFilled = Math.min(filled, shownTotal);
  const head = el(`<div class="goalhead">${practice?`<div class="tag">${S.split_practice}</div>`:''}<img src="img/${srcOf(goal)||'teddybear.png'}" alt=""><div class="gh-n">${esc(goal.name)}</div></div>`);
  c.ui.area.appendChild(head);
  const coinHTML = '<i class="c100 mini"></i>';
  const cols = shownTotal<=10 ? 5 : shownTotal<=20 ? 10 : 10, size = shownTotal<=10 ? 104 : shownTotal<=20 ? 80 : 64;
  // 目標バー（丸）：上は見るだけ
  c.ui.say(fill(c.s('intro'), goal.name));
  const grid = await tapSlots(c, {cols, n:shownTotal, filled:shownFilled, size, gap:8, top:200, left:300, fullHTML:coinHTML, waitOnly:true, cls:'goalgrid'});
  await c.ui.waitNext(S.next_short);
  grid.remove();
  // 空の丸を1つずつ押して数える（1画面10こまで。数えた丸は消さない）
  const empty = Math.max(0, total - filled);
  let g2 = null;
  if(empty>0){
    const n = Math.min(10, empty);
    c.ui.say(c.s('count'));
    g2 = await tapSlots(c, {cols: Math.min(5, n), n, size:110, gap:12, top:160, left:330, fullHTML:coinHTML, cls:'goalgrid'});
    await wait(400);
    c.ui.happy(); c.ui.say(fill(S.remain_coins, empty)); await wait(2200);
  }
  if(g2) g2.remove();
  let res = `${goal.name}：あと ${Math.max(0,total-filled)}まい`;
  if(!c.a3){
    const perYen = practice ? 0 : Money.weeklyTameru(), per = Math.max(1, Math.floor(perYen/100));
    const remainCoins = Math.max(0, total - filled);
    if(remainCoins>0){
      // 目標の見せ方（fix_list A1）：14夜以内だけ「あと◯かい ねたら」。それより先は 1000えんの ひ の数か「おおきな ゆめ」
      const gv = Screens.goalView({name:goal.name, price:goal.price, img:srcOf(goal)||'teddybear.png'}, saved, perYen, {cls:'inplay'});
      if(gv){
        head.classList.add('k-hide');
        const say = gv.kind==='zero' ? c.s('zero') : gv.kind==='nights' ? fill(c.s('nights'), Money.nights(saved, perYen, goal)) : gv.voice;
        await talk(c, say, {node:gv.node});
        res += `・${gv.kind}`;
        head.classList.remove('k-hide');
      }
      // どっちが はやく とどく？（1しゅう＝おつきさまの札 1まい。少ないほうが はやい）
      const R = Math.min(remainCoins, 12); let k = Math.min(per, 3);
      let wA = Math.ceil(R/k), wB = Math.ceil(R/(k+1));
      if(wA===wB){ k = 1; wA = R; wB = Math.ceil(R/2); }
      if(wA>wB){
        const bar = (kk, w) => `<div class="cmp"><div class="cmp-l">${fill(S.per_week, kk)}</div><div class="cmp-s">${'<i><img src="img/crescentmoon.png" alt=""></i>'.repeat(w)}</div></div>`;
        const items = shuffle([{id:'a', w:wA, k}, {id:'b', w:wB, k:k+1}]);
        head.classList.add('k-hide');
        await choose(c, {text:c.s('compare'), items, answer:'b', hint:c.s('hintCompare'), w:450, h:200, top:200, render: it=>bar(it.k, it.w)});
        head.classList.remove('k-hide');
      }
    }
  }
  head.remove();
  await talk(c, c.s('end'));
  return {res};
};

/* ---- おかね：おみせやさん（仮のお金。本物とつながらない） ---- */
async function shopRound(c, o){
  // o: {wallet, shelf:[item], say, fixedPrice?}
  const ui = c.ui;
  let wallet = o.wallet;
  ui.say(o.say);
  const stall = el(`<div class="stall"><div class="awning"></div><img class="keeper" src="img/penguin.png" alt=""></div>`);
  const w = 180, gap = 22, total = o.shelf.length*w + (o.shelf.length-1)*gap;
  const shelf = el(`<div class="shelf" style="left:${600-total/2}px;width:${total}px"></div>`);
  o.shelf.forEach(it=>{ const b = el(`<button class="card item" style="width:${w}px">${it.multi ? `<div class="multi">${it.multi.map(m=>`<img src="img/${efile(m.emoji)}" style="width:70px" alt="">`).join('')}</div>` : `<img src="img/${efile(it.emoji)}" alt="">`}<div class="iname">${esc(it.label)}</div><div class="coinrow">${'<i class="c100 mini"></i>'.repeat(it.price)}</div><div class="iprice">${it.price*100}えん</div></button>`); b._it = it; shelf.appendChild(b); });
  const counter = el(`<div class="counter"><div class="lab">トレイ</div><div class="paid"></div></div>`);
  const wal = el(`<div class="wallet"><div class="lab">おさいふ</div><div class="wcoins"></div></div>`);
  const pay = el(`<button class="btn-c paybtn k-hide"><span class="tt y">${S.shop_pay}</span></button>`);
  const bag = el(`<img class="shopbag" src="img/shoppingbags.png" alt="">`);
  [stall, shelf, counter, wal, pay, bag].forEach(x=>ui.area.appendChild(x));
  const wc = wal.querySelector('.wcoins'), paid = counter.querySelector('.paid');
  for(let i=0;i<wallet;i++) wc.appendChild(el(`<button class="wcoin"><i class="c100"></i></button>`));
  let sel = null, onTray = 0, misses = 0;
  const clearTray = () => { paid.innerHTML=''; onTray = 0; [...wc.children].forEach(x=>x.classList.remove('used')); };
  return await new Promise(res=>{
    const addCoin = async b => {
      if(!sel){ ui.hint(S.shop_pick); [...shelf.children].forEach(x=>K.restart(x,'wig')); return; }
      if(b.classList.contains('used')) return;
      b.classList.add('used'); onTray++;
      await K.fly(el('<div class="c100 mini"></div>'), K.center(b), K.center(paid), {dur:420, lift:110, s0:1.6, s1:1});
      const m = el('<button class="pcoin"><i class="c100 mini"></i></button>'); paid.appendChild(m); K.purun(m);
      V.say(S.count_words[onTray-1]||String(onTray), {noRepeat:true});
      K.tap(m, ()=>{ m.remove(); onTray--; const back = [...wc.children].reverse().find(x=>x.classList.contains('used')); if(back) back.classList.remove('used'); paid.querySelectorAll('.pcoin').forEach(x=>x.classList.remove('glowhint')); });
    };
    // 押しても、指で トレイへ 引っぱっても入る（fix_list A5）
    [...wc.children].forEach(b=>{
      let sx = null, sy, drag = false;
      b.addEventListener('pointerdown', e=>{ if(b.classList.contains('used')) return; sx = e.clientX; sy = e.clientY; drag = false; try{ b.setPointerCapture(e.pointerId); }catch(_){} });
      b.addEventListener('pointermove', e=>{ if(sx==null) return; const k = K.sc||1, dx = (e.clientX-sx)/k, dy = (e.clientY-sy)/k; if(!drag && Math.hypot(dx,dy)>12){ drag = true; b.classList.add('drag'); } if(drag) b.style.transform = `translate(${dx}px,${dy}px) scale(1.1)`; });
      b.addEventListener('pointerup', e=>{
        if(sx==null) return; sx = null;
        if(!drag) return;
        b._dragged = true; b.classList.remove('drag'); b.style.transform = '';
        const q = counter.getBoundingClientRect(), pad = 40*(K.sc||1);
        if(e.clientX>q.left-pad && e.clientX<q.right+pad && e.clientY>q.top-pad && e.clientY<q.bottom+pad) addCoin(b);
      });
      b.addEventListener('click', ()=>{ if(b._dragged){ b._dragged = false; return; } addCoin(b); });
    });
    [...shelf.children].forEach(b=>K.tap(b, ()=>{
      const it = b._it;
      [...shelf.children].forEach(x=>x.classList.remove('sel'));
      clearTray();
      if(it.price > wallet){ sel = null; K.restart(b,'wig'); ui.hint(S.shop_cant); pay.classList.add('k-hide'); return; }
      sel = b; b.classList.add('sel'); K.purun(b);
      ui.say(fill(S.shop_put, it.label, it.price*100));
      pay.classList.remove('k-hide'); K.restart(pay,'k-pop');
    }));
    K.tap(pay, async()=>{
      if(!sel) return;
      const need = sel._it.price;
      if(onTray < need){ misses++; ui.hint(fill(c.s('hintLess')||S.shop_short, need-onTray)); K.restart(counter,'wig'); return; }
      if(onTray > need){ misses++; ui.hint(fill(c.s('hintMore')||S.shop_over, onTray-need)); K.restart(counter,'wig'); [...paid.querySelectorAll('.pcoin')].slice(need).forEach(x=>x.classList.add('glowhint')); return; }
      const it = sel._it, card = sel; sel = null; pay.classList.add('k-hide');
      K.purun(stall.querySelector('.keeper')); ui.happy(); ui.say(S.shop_thanks);
      paid.innerHTML = '';
      const src = card.querySelector('img').getAttribute('src');
      const bc = K.center(bag);
      await K.fly(el(`<img src="${src}" style="width:90px" alt="">`), K.center(card), bc, {dur:700, lift:160, s1:.6});
      K.purun(bag); K.sparkle(bc.x, bc.y, {n:10, dist:70});
      await wait(1100);
      [stall, shelf, counter, wal, pay, bag].forEach(x=>x.remove());
      res({item:it, misses, left: wallet-need});
    });
  });
}
DRIVERS['okane.omise'] = async c => {
  const d = c.d, by = id => Object.assign({}, (d.items||[]).find(x=>x.id===id) || {id, label:id, emoji:'Red apple', price:1});
  const R = d.rounds || [];
  const names = [];
  // 1：お客さん
  const r1 = R[0] || {wallet:5, shelf:['ringo','onigiri','fuusen']};
  let shelf1 = (r1.shelf||[]).map(by); if(c.a3) shelf1 = shelf1.map(x=>Object.assign(x,{price:1}));
  const a = await shopRound(c, {wallet: c.a3 ? 3 : r1.wallet||5, shelf:shelf1, say:c.s('r1')});
  names.push(a.item.label);
  const got = [a.item];
  if(!c.a3 && !c.timeUp()){
    // 2：3まいで ふうせん か おにぎり＋りんご
    const f = by('fuusen'), on = by('onigiri'), ri = by('ringo');
    const set = {id:'set', label:`${on.label}と ${ri.label}`, price:on.price+ri.price, multi:[on, ri]};
    const b = await shopRound(c, {wallet:(R[1]||{}).wallet||3, shelf:[f, set], say:c.s('r2')});
    names.push(b.item.label); got.push(b.item.multi ? b.item.multi[0] : b.item);
  }
  if(!c.a3 && !c.timeUp()){
    // 3：おみせやさん。たねぴよが ドーナツを 1まい か 2まいで かう
    const r3 = R[2] || {wants:'donut'}; const it = by(r3.wants||'donut');
    const pays = Math.random()<.5 ? 1 : 2;
    const node = el(`<div class="r3"><div class="card r3item"><img src="img/${efile(it.emoji)}" alt=""><div class="iname">${esc(it.label)}</div><div class="coinrow">${'<i class="c100 mini"></i>'.repeat(it.price)}</div><div class="iprice">${it.price*100}えん</div></div>
      <div class="r3pay"><div class="piyo" data-piyo style="width:120px;height:120px"></div><div class="tray2"><div class="lab">たねぴよの おかね</div><div class="coinrow">${'<i class="c100 mini"></i>'.repeat(pays)}</div></div></div></div>`);
    c.ui.area.appendChild(node); K.hydrate(node);
    const ans = pays >= it.price ? 'tariru' : 'tarinai';
    const opts = (r3.options||[{id:'tariru',label:'たりる'},{id:'tarinai',label:'たりない'}]).map(o=>Object.assign({}, o, {text:o.label, label:null}));
    await choose(c, {text:c.s('r3'), items:opts, answer:ans, hint:c.s('hintR3'), top:430, w:200, h:120});
    node.remove();
  }
  // 買った物は手に入る：島に かざる（fix_list A4）
  const g0 = got[0];
  if(g0 && g0.emoji){
    c.album({emojis:got.map(x=>x.emoji).filter(Boolean).slice(0,2), labels:got.map(x=>x.label).slice(0,2)});
    const node = el(`<div class="card qshow big gotitem" style="top:150px">${picHTML({emoji:g0.emoji, label:g0.label}, 128)}</div>`);
    c.ui.happy(); K.confetti({x:512, y:280, n:30});
    await talk(c, S.omise_got(g0.label), {node});
  }
  if(!c.a3) await talk(c, c.s('end'));
  return {res:`かった：${names.join('・')}`};
};

/* ---- ことば：しりとり れっしゃ ---- */
DRIVERS['kotoba.shiritori'] = async c => {
  const words = (c.d.words||[]).filter(w=>w && w.kana);
  if(c.a3) return tekuteku(c, words);
  const used = new Set();
  const train = el(`<div class="train"><div class="cars"></div></div>`); c.ui.area.appendChild(train);
  const cars = train.querySelector('.cars');
  let nCars = 0;
  const addCar = (w, big) => {
    const car = el(`<div class="car">${w.emoji ? `<img src="img/${efile(w.emoji)}" alt="${esc(w.kana)}">` : `<div class="q">？</div>`}<div class="kana">${w.kana ? [...w.kana].map((ch,i,a)=>`<b class="${i===a.length-1?'last':''}">${esc(ch)}</b>`).join('') : `<b class="last big">${esc(big)}</b>`}</div><i class="wh l"></i><i class="wh r"></i></div>`);
    cars.appendChild(car); nCars++;
    while(cars.children.length>5) cars.firstElementChild.remove();
    K.restart(car,'k-pop'); const p = K.center(car); K.sparkle(p.x, p.y, {n:8, dist:60});
    return car;
  };
  const startWord = () => { const pool = words.filter(w=>kanaLast(w.kana)!=='ん' && !used.has(w.kana)); const w = rnd(pool.length?pool:words); used.add(w.kana); return w; };
  let w0 = startWord(); addCar(w0);
  c.ui.say(fill(c.s('intro'), w0.kana)); await wait(2600);
  let sound = kanaLast(w0.kana), stations = 0;
  while(nCars < 6 && !c.timeUp()){
    // こどもの番
    c.ui.say(fill(c.s('yourTurn'), sound, sound));
    const hintBtn = el(`<button class="btn-c blue hintbtn"><img src="img/lightbulb.png" alt=""><span class="tt b">ヒント</span></button>`); c.ui.area.appendChild(hintBtn);
    const j = judge(c, {buttons:['つながった','もう一回'], prompt:`「${sound}」から始まる言葉が言えたら「つながった」。音がずれていても大丈夫です。`});
    let got = null;
    while(!got){
      const hintP = new Promise(r=>K.tap(hintBtn, ()=>r('hint')));
      const v = await Promise.race([j.promise.then(i=>({judge:i})), hintP]);
      if(v==='hint'){
        const cand = shuffle(words.filter(w=>kanaFirst(w.kana)===sound && !used.has(w.kana))).slice(0,3);
        if(!cand.length){ c.ui.say(c.s('askFamily')); continue; }
        j.cancel(); hintBtn.remove();
        const r = await choose(c, {text:S.shiri_pick, items:cand.map((w,i)=>({id:'h'+i, emoji:w.emoji, label:w.kana, w})), answer:null, top:450, w:170, h:160, silent:true, holdMs:400});
        got = {w:r.item.w};
      } else if(v.judge===0){
        hintBtn.remove();
        const k = await kanaGrid(c);
        got = {last:k};
      } else {
        c.ui.say(c.s('again')); hintBtn.classList.add('glowhint');
        const j2 = judge(c, {buttons:['つながった','もう一回'], prompt:`「${sound}」から始まる言葉が言えたら「つながった」。`});
        j.promise = j2.promise; j.cancel = j2.cancel;
      }
    }
    if(got.w){ used.add(got.w.kana); addCar(got.w); sound = kanaLast(got.w.kana); }
    else { addCar({}, got.last); sound = SMALL[got.last]||got.last; }
    c.ui.happy();
    if(sound==='ん'){ stations++; c.ui.say(c.s('nStation')); await wait(2600); cars.innerHTML=''; w0 = startWord(); addCar(w0); sound = kanaLast(w0.kana); c.ui.say(fill(c.s('intro'), w0.kana)); await wait(2200); continue; }
    if(nCars>=6 || c.timeUp()) break;
    await wait(900);
    // たねぴよの番
    const mine = words.filter(w=>kanaFirst(w.kana)===sound && kanaLast(w.kana)!=='ん' && !used.has(w.kana));
    if(mine.length){ const w = rnd(mine); used.add(w.kana); c.ui.say(fill(c.s('tanepiyo'), w.kana)); addCar(w); sound = kanaLast(w.kana); await wait(2200); }
    else { c.ui.say(fill(c.s('tanepiyoStuck'), sound)); await wait(2400); }
  }
  c.ui.say(fill(c.s('end'), nCars + stations)); c.ui.happy(); K.confetti({x:512, y:360});
  await c.ui.waitNext(S.next_short);
  train.remove();
  return {res:`しりとり ${nCars}りょう`};
};
/* 3歳：てくてく ことば（音の数だけ足あとを押す。判定なし） */
async function tekuteku(c, words){
  const pool = shuffle(words.filter(w=>[...w.kana].length>=2 && [...w.kana].length<=3 && !/[ゃゅょっー]/.test(w.kana))).slice(0,3);
  for(const w of pool){
    const ch = [...w.kana];
    const card = el(`<div class="card qshow" style="top:140px">${picHTML({emoji:w.emoji, label:w.kana}, 120)}</div>`); c.ui.area.appendChild(card);
    c.ui.say(`${w.kana}。 ${S.teku_say}`);
    const W = ch.length*130, row = el(`<div class="feet" style="left:${512-W/2}px;width:${W}px"></div>`);
    ch.forEach(()=>row.appendChild(el(`<button class="foot"><img src="img/footprints.png" alt=""></button>`)));
    c.ui.area.appendChild(row);
    let k = 0;
    await new Promise(res=>[...row.children].forEach((b,i)=>K.tap(b, ()=>{ if(i!==k){ [...row.children][k].classList.add('glowhint'); return; } b.classList.remove('glowhint'); b.classList.add('on'); K.purun(b); V.say(ch[i], {noRepeat:true}); k++; if(k===ch.length) setTimeout(res, 700); })));
    c.ui.say(`${w.kana}！ ${rnd(S.teku_praise)}`); c.ui.happy(); const pc = K.center(row); K.sparkle(pc.x, pc.y, {n:12, dist:90}); await wait(2200); card.remove(); row.remove();
  }
  return {res:'てくてく ことば'};
}

/* ---- ことば：よめたら ひらく ---- */
DRIVERS['kotoba.yometara'] = async c => {
  const lv = c.d.levels || [];
  if(c.a3) return mojiNoOuchi(c);
  const base = Store.state.settings.yomiLevel || 1, mix = Store.state.yomi.mix || 0;
  const L = n => ((lv.find(l=>l.level===n && l.enabled!==false)||{}).words)||[];
  let list = shuffle(L(base)).slice(0, 5);
  const other = base + mix;
  if(mix && L(other).length){ list = list.slice(0,3).concat(shuffle(L(other)).slice(0,2)); list = shuffle(list); }
  let readOk = 0, together = 0; const opened = [];
  for(const w of list){
    if(c.timeUp()) break;
    const ch = [...w.kana];
    const W = ch.length*116, door = el(`<div class="doorwrap"><div class="word" style="width:${W}px">${ch.map(x=>`<button class="ch">${esc(x)}</button>`).join('')}</div><div class="door"><div class="behind"><img src="img/${efile(w.emoji)}" alt="${esc(w.kana)}"></div><div class="leaf"><i class="knob"></i></div></div></div>`);
    c.ui.area.appendChild(door); K.restart(door,'k-pop');
    c.ui.say(c.s('read'));
    door.querySelectorAll('.ch').forEach((b,i)=>K.tap(b, ()=>{ K.purun(b); V.say(ch[i], {noRepeat:true}); }));
    const hintBtn = el(`<button class="btn-c blue hintbtn"><img src="img/lightbulb.png" alt=""><span class="tt b">ヒント</span></button>`); c.ui.area.appendChild(hintBtn);
    let usedHint = false;
    K.tap(hintBtn, async()=>{ usedHint = true; c.ui.say(c.s('hint')); await wait(1100); for(const [i,b] of [...door.querySelectorAll('.ch')].entries()){ b.classList.add('lit'); V.say(ch[i], {noRepeat:true}); await wait(900); b.classList.remove('lit'); } });
    const i = await judge(c, {buttons:['よめた','いっしょに'], prompt:`「${w.kana}」が読めたら「よめた」。読み間違いは直さず「いっしょに」へ。`}).promise;
    hintBtn.remove();
    if(i===1){ together++; c.ui.say(fill(c.s('together'), ...ch.slice(0,2)) + (ch.length>2 ? '…' + ch.slice(2).join('…') : ''), ch.join('… ')); await wait(2600 + ch.length*500); }
    else if(!usedHint) readOk++;
    door.classList.add('open'); c.ui.happy();
    const p = K.center(door.querySelector('.door')); K.sparkle(p.x, p.y, {n:14, dist:110});
    c.ui.say(fill(c.s('open'), w.kana));
    opened.push(w);
    await wait(2200); door.remove();
  }
  // 次の回の段（4語以上ヒントなしで よめた → 1つ上を2語、いっしょに 3語以上 → 1つ下を2語）
  Store.state.yomi.mix = readOk>=4 && L(base+1).length ? 1 : together>=3 && base>1 ? -1 : 0;
  const shelf = el(`<div class="openshelf">${opened.map(w=>picHTML({emoji:w.emoji, label:w.kana}, 90)).join('')}</div>`);
  await talk(c, c.s('end'), {node:shelf});
  return {res:`よめた ${readOk}／${opened.length}（いっしょに ${together}）`};
};
/* 3歳：もじの おうち（名前の字を押すと音、その音で始まる絵が3つ） */
async function mojiNoOuchi(c){
  const name = Store.state.settings.childName || 'たねぴよ';
  const all = []; for(const l of (c.d.levels||[])) for(const w of (l.words||[])) all.push({kana:kataToHira(w.kana), emoji:w.emoji});
  for(const w of ((Play.game('kotoba.shiritori')||{}).data||{}).words||[]) all.push(w);
  const ch = [...name];
  const W = ch.length*120, row = el(`<div class="word" style="position:absolute;left:${512-W/2}px;top:150px;width:${W}px">${ch.map(x=>`<button class="ch">${esc(x)}</button>`).join('')}</div>`);
  c.ui.area.appendChild(row); c.ui.say(S.moji_say);
  let pics = null;
  [...row.children].forEach((b,i)=>K.tap(b, ()=>{
    K.purun(b); V.say(ch[i], {noRepeat:true});
    pics && pics.remove();
    const cand = shuffle(all.filter(w=>kanaFirst(w.kana)===(SMALL[ch[i]]||ch[i]))).slice(0,3);
    pics = el(`<div class="openshelf" style="top:330px">${cand.map(w=>picHTML({emoji:w.emoji, label:w.kana}, 96)).join('') || '<div class="ptext">？</div>'}</div>`);
    c.ui.area.appendChild(pics);
  }));
  await c.ui.waitNext(S.next_short);
  row.remove(); pics && pics.remove();
  return {res:'もじの おうち'};
}

/* ---- ことば：おはなし サイコロ ---- */
DRIVERS['kotoba.saikoro'] = async c => {
  const dice = c.d.dice || {}, keys = c.a3 ? ['dare'] : ['dare','doko','nani'];
  c.ui.say(c.s('intro')); await wait(1500);
  c.ui.say(c.s('roll'));
  const W = keys.length*230, row = el(`<div class="dicerow" style="left:${512-W/2}px;width:${W}px"></div>`);
  const got = {};
  keys.forEach(k=>{ const b = el(`<button class="sdie"><div class="face"><span class="q">？</span></div></button>`); b._k = k; row.appendChild(b); });
  c.ui.area.appendChild(row);
  const nextP = c.ui.waitNext(S.next_short, {hidden:true});
  [...row.children].forEach(b=>K.tap(b, async()=>{
    if(b.dataset.busy) return; b.dataset.busy = 1;
    const faces = dice[b._k]||[]; const f = b.querySelector('.face');
    K.restart(b,'k-shake');
    for(let i=0;i<7;i++){ const x = rnd(faces); f.innerHTML = `<img src="img/${efile(x.emoji)}" alt="">`; await wait(80); }
    const x = rnd(faces); got[b._k] = x;
    f.innerHTML = picHTML(x, 100); K.purun(b); V.say(x.label, {noRepeat:true});
    delete b.dataset.busy;
    if(keys.every(k=>got[k])) c.ui.showNext();
  }));
  await nextP;
  row.remove();
  const strip = el(`<div class="strip">${keys.map(k=>`<div class="card stc">${picHTML(got[k], 80)}</div>`).join('')}</div>`);
  const crowd = c.d.crowd || [];
  let ci = 0; const nt = note(c, crowd[0] && crowd[0].text);
  const iv = setInterval(()=>{ if(!nt || !crowd.length) return; ci = (ci+1)%crowd.length; nt.innerHTML = `<b>おとなへ</b>${esc(crowd[ci].text)}`; }, 15000);
  const recs = [];
  recs.push(await record(c, {text:c.s('tell'), maxSec:(c.g.steps[2]||{}).maxSec||90, node:strip, keepNode:true, micTop:350, optional:false}));
  if(!c.a3){
    const r = await choose(c, {text:c.s('more'), items:(c.g.steps[3]||{}).items || [{id:'tsuzuki',label:'つづきを はなす',emoji:'Studio microphone'},{id:'owari',label:'おしまい',emoji:'Open book'}], answer:null, top:380, silent:true, holdMs:400});
    if(r.item.id==='tsuzuki') recs.push(await record(c, {text:S.rec_more, maxSec:60, node:strip, keepNode:true, micTop:350}));
  }
  clearInterval(iv); nt && nt.remove();
  const picks = keys.map(k=>got[k]).filter(Boolean);
  c.album({emojis:picks.map(p=>p.emoji), labels:picks.map(p=>p.label), recs:recs.filter(Boolean)});
  strip.remove();
  const page = el(`<div class="albumcard book">${picks.map(p=>picHTML(p, 90)).join('')}${recs.some(Boolean)?'<img class="ac-mic" src="img/studiomicrophone.png" alt="">':''}</div>`);
  await talk(c, c.s('save'), {node:page});
  return {res:`おはなし：${picks.map(p=>p.label).join('・')}`};
};

/* ---- かず：パッと かず ---- */
function renderFlash(r, groups){
  const n = r.n|0, item = r.item ? efile(r.item) : null;
  const col = (i) => groups && groups.length>1 && i >= groups[0] ? 'g2' : '';
  if(r.render==='tenframe'){
    let h = '<div class="tenframe">'; for(let i=0;i<10;i++) h += `<i class="tf ${col(i)}">${i<n ? (item?`<img src="img/${item}" alt="">`:'<b></b>') : ''}</i>`; return h + '</div>';
  }
  if(r.render==='fingers'){
    const hand = (k, off) => `<div class="hand">${[0,1,2,3,4].map(i=>`<i class="fg f${i} ${i<k?'up':''} ${groups&&groups.length>1&&off>=groups[0]?'g2':''}"></i>`).join('')}<div class="palm"></div></div>`;
    return `<div class="hands">${hand(Math.min(5,n),0)}${n>5?hand(n-5,5):''}</div>`;
  }
  if(r.render==='scatter'){
    const spots = shuffle([[10,12],[55,8],[30,40],[72,42],[8,62],[50,70],[80,74],[30,78]]).slice(0,n);
    return `<div class="scatter">${spots.map(([x,y],i)=>`<img class="${col(i)}" src="img/${item||'ladybeetle.png'}" style="left:${x}%;top:${y}%" alt="">`).join('')}</div>`;
  }
  // dice
  return `<div class="dicebig">${dotsHTML(n, groups&&groups.length>1?'grp':'')}</div>`;
}
DRIVERS['kazu.patto'] = async c => {
  let rounds = (c.d.rounds||[]).slice();
  const showMs0 = c.a3 ? 1500 : (c.d.showMs||1000);
  if(c.a3) rounds = [1,2,3,4,2,3].map(n=>({render:'scatter', n, item:'Rabbit face'}));
  let ok = 0, k = 0;
  for(const r of rounds){
    if(c.timeUp()) break;
    k++;
    const card = el(`<div class="card flashcard" style="top:140px">${renderFlash(r)}</div>`); c.ui.area.appendChild(card);
    const peek = async(ms)=>{ card.classList.remove('hid'); K.purun(card); await wait(ms); card.classList.add('hid'); };
    c.ui.say(S.flash_watch); await wait(900);
    await peek(showMs0);
    let opts;
    if(c.a3){ const o2 = r.n>1 ? r.n-1 : r.n+1; opts = shuffle([r.n, o2]).map(n=>({id:n, dots:n})); }
    else { let lo = r.n-1, hi = r.n+1; if(lo<1){ lo = r.n+2; } if(hi>10){ hi = r.n-2; } opts = shuffle([r.n, lo, hi]).map(n=>({id:n, num:n})); }
    const x = await choose(c, {text:c.s('q'), items:opts, answer:r.n, top:430, w:170, h:150,
      onMiss: async(m)=>{ if(m===1){ await wait(500); c.ui.say(c.s('hintAgain')); await wait(900); await peek(1500); c.ui.say(c.s('q')); }
        else { card.classList.remove('hid'); c.ui.say(c.s('together')); const its = card.querySelectorAll('.dots i, .tf img, .tf b, .fg.up, .scatter img'); for(const [i,e] of [...its].entries()){ e.classList.add('cnt'); V.say(S.count_words[i], {noRepeat:true}); await wait(650); } } },
      together: it => `${it.num ?? it.dots}！ いっしょに かぞえたね`});
    if(x.how==='ok') ok++;
    card.remove();
    if(!c.a3 && k%2===0 && r.groups && r.groups.length>1){
      const node = el(`<div class="card flashcard seen" style="top:140px">${renderFlash(r, r.groups)}</div>`);
      const nt = note(c, '「どう見えた？」と聞いて、見え方をそのまま言葉にしてみますか？');
      await talk(c, fill(c.s('howSeen'), r.groups[0], r.groups[1]), {node});
      nt && nt.remove();
    }
  }
  await talk(c, c.s('end'));
  return {res:`パッと かず ${k}もん`};
};

/* ---- かず：10の マス ---- */
DRIVERS['kazu.10masu'] = async c => {
  const item = efile((c.d.frame||{}).item || 'Cookie');
  const H = it => `<img src="img/${it}" alt="">`;
  if(c.a3){
    c.ui.say(S.plate5_say);
    const basket = el(`<button class="berrybox"><img class="bk" src="img/basket.png" alt=""><div class="bx">${'<img src="img/strawberry.png" alt="">'.repeat(5)}</div></button>`);
    c.ui.area.appendChild(basket);
    const g = await tapSlots(c, {cols:5, n:5, size:110, gap:14, top:300, fullHTML:H('strawberry.png'), cls:'plate5', from:basket});
    basket.remove();
    c.ui.happy(); c.ui.say(S.plate5_full); await wait(2000); g.remove();
    return {res:'いちごを 5こ'};
  }
  const rounds = c.d.rounds || [];
  let n = 0;
  for(const r of rounds.filter(r=>r.kind==='closed')){
    if(c.timeUp()) break;
    n++;
    const have = r.have|0, need = 10-have;
    const frame = await tapSlots(c, {cols:5, n:10, filled:have, size:110, gap:10, top:140, fullHTML:H(item), waitOnly:true, cls:'tenf'});
    let lo = need-1, hi = need+1; if(lo<1) lo = need+2; if(hi>10) hi = need-2;
    const r1 = await choose(c, {text:fill(c.s('q'), have), items:shuffle([need, lo, hi]).map(v=>({id:v, num:v})), answer:need, hint:c.s('hintBlink'), top:420, w:160, h:130,
      onMiss: async m=>{ if(m===1){ frame.querySelectorAll('.slot2:not(.full)').forEach(s=>s.classList.add('glowhint')); setTimeout(()=>frame.querySelectorAll('.glowhint').forEach(s=>s.classList.remove('glowhint')), 2600); } },
      together: it => `${it.num}！ いれながら かぞえよう`});
    frame.remove();
    c.ui.say(c.s('fill'));
    const g = await tapSlots(c, {cols:5, n:10, filled:have, size:110, gap:10, top:140, fullHTML:H(item), cls:'tenf'});
    c.ui.happy(); c.ui.say(fill(c.s('full'), need)); await wait(1800); g.remove();
  }
  // 10こを ふたつの おさらに（どう分けても正解。2回まで）
  const pl = c.d.plates || [{id:'plateA', label:'たねぴよの おさら'},{id:'plateB', label:'あなたの おさら'}];
  const found = [];
  for(let t=0; t<2 && !c.timeUp(); t++){
    c.ui.say(t ? c.s('openAfter').replace(/◯と◯ で 10 だね。/, '') : c.s('open'));
    const row = el(`<div class="pool cookies" style="left:${512-5*120/2}px;top:126px;width:${5*120}px"></div>`);
    const pcs = []; for(let i=0;i<10;i++){ const b = el(`<button class="pitem">${H(item)}</button>`); row.appendChild(b); pcs.push(b); }
    const plates = el(`<div class="plates">${pl.map((p,i)=>`<button class="dish p${i}" data-id="${esc(p.id)}"><div class="pl-l">${esc(p.label)}</div><div class="tin"></div></button>`).join('')}</div>`);
    const found0 = el(`<div class="splits">${found.map(f=>`<div class="spl">${f[0]}と${f[1]}</div>`).join('')}</div>`);
    [row, plates, found0].forEach(x=>c.ui.area.appendChild(x));
    const cnt = {}; pl.forEach(p=>cnt[p.id]=0);
    await sortInto(c, {pieces:pcs, targets:[...plates.children], autoPick:true, done:pl=>pl===10,
      onPlace:(b,t)=>{ cnt[t.dataset.id]++; t.querySelector('.tin').insertAdjacentHTML('beforeend', H(item)); V.say(String(cnt[t.dataset.id])+'こ', {noRepeat:true}); }});
    const a = cnt[pl[0].id], b = cnt[pl[1].id]; found.push([a,b]);
    c.ui.happy(); K.confetti({x:512, y:420});
    c.ui.say(fill(c.s('openAfter'), a, b)); await wait(2600);
    [row, plates, found0].forEach(x=>x.remove());
  }
  await talk(c, c.s('real'));
  return {res:`10の マス ${n}もん・${found.map(f=>f.join('と')).join('、')}`};
};

/* ---- かず：1〜10 すごろく（一直線・同じ色・同じ大きさ） ---- */
DRIVERS['kazu.sugoroku'] = async c => {
  const faces = c.a3 ? [1,1,1,2,2,2] : ((c.d.die||{}).faces || [1,1,2,2,3,3]);
  const N = 10, cw = 96, gap = 4, left = 512 - (N*cw + (N-1)*gap)/2, top = 330;
  const brd = el(`<div class="board1" style="left:${left}px;top:${top}px;width:${N*cw+(N-1)*gap}px"><div class="startpad">スタート</div></div>`);
  const cells = [];
  for(let i=0;i<N;i++){ const s = el(`<button class="sq1" style="left:${i*(cw+gap)}px;width:${cw}px"><span>${i+1}</span></button>`); brd.appendChild(s); cells.push(s); }
  c.ui.area.appendChild(brd);
  c.ui.helper && c.ui.helper.classList.add('k-hide'); // たねぴよは盤の上のコマになる
  const me = el(`<div class="pc me"><img src="img/girl.png" alt=""></div>`), tp = el(`<div class="pc tp" data-piyo></div>`);
  brd.appendChild(me); brd.appendChild(tp); K.hydrate(brd);
  const pos = {me:0, tp:0};
  const place = () => {
    const x = p => p===0 ? cw/2 - 8 : (p-1)*(cw+gap) + cw/2;
    me.style.left = (x(pos.me) - 40)+'px'; tp.style.left = (x(pos.tp) - 40)+'px';
  };
  place();
  const die = el(`<button class="btn-c die1"><div class="face">${dotsHTML(1)}</div></button>`); c.ui.area.appendChild(die);
  const roll = async () => { K.restart(die,'k-shake'); for(let i=0;i<6;i++){ die.querySelector('.face').innerHTML = dotsHTML(rnd(faces)); await wait(90); } const v = rnd(faces); die.querySelector('.face').innerHTML = dotsHTML(v); K.purun(die); return v; };
  const tapDie = () => new Promise(r=>{ die.classList.remove('off'); die.classList.add('glow'); const h = ()=>{ die.removeEventListener('click', h); die.classList.remove('glow'); r(); }; die.addEventListener('click', h); });
  c.ui.say(c.s('intro'));
  let turn = 0;
  while((pos.me < N || pos.tp < N)){
    if(pos.me < N){
      turn++;
      if(turn>1) c.ui.say(S.board_roll);
      await tapDie(); die.classList.add('off');
      const v = await roll();
      const steps = Math.min(v, N - pos.me);
      c.ui.say(fill(c.s('rolled'), v, v));
      for(let s=0; s<steps; s++){
        const target = cells[pos.me]; // 次のマス（pos は1はじまり）
        if(c.a3){ await wait(700); }
        else await new Promise(res=>{
          target.classList.add('want');
          let idle = setTimeout(()=>target.classList.add('glowhint'), 3000);
          const h = (e)=>{ const b = e.currentTarget; if(b!==target){ K.restart(b,'wig'); target.classList.add('glowhint'); c.ui.hint(c.s('next')); return; } clearTimeout(idle); cells.forEach(x=>x.removeEventListener('click', h)); target.classList.remove('glowhint','want'); res(); };
          cells.forEach(x=>x.addEventListener('click', h));
        });
        pos.me++; place(); K.purun(target); V.say(S.count_words[pos.me-1], {noRepeat:true});
        const p = K.center(target); K.sparkle(p.x, p.y, {n:6, dist:45});
        await wait(c.a3 ? 300 : 250);
      }
      if(pos.me>=N){ c.ui.happy(); K.confetti({x:K.center(cells[N-1]).x, y:top}); await wait(800); }
      // まえに いるのは どっち？（子どもの3回目の番）
      if(!c.a3 && turn===3 && pos.me<N && pos.tp<N && pos.tp>0){
        const items = [{id:'child', img:'girl.png', label:'あなた'}, {id:'tanepiyo', img:'chickf.png', label:'たねぴよ'}];
        const ans = pos.me===pos.tp ? null : (pos.me>pos.tp ? 'child' : 'tanepiyo');
        die.classList.add('k-hide');
        await choose(c, {text:fill(c.s('whoAhead'), pos.me, pos.tp), items, answer:ans, hint:c.s('hintAhead'), top:490, w:210, h:165});
        die.classList.remove('k-hide');
      }
    }
    if(pos.tp < N){
      await wait(600);
      const v = rnd(faces), steps = Math.min(v, N - pos.tp);
      die.querySelector('.face').innerHTML = dotsHTML(v); K.purun(die);
      const said = []; for(let s=1; s<=steps; s++) said.push(S.count_words[pos.tp+s-1]);
      c.ui.say(`${String((c.g.say||{}).tanepiyo||'たねぴよの ばん。').split('。')[0]}。 ${said.join('、')}！`);
      for(let s=0; s<steps; s++){ await wait(620); pos.tp++; place(); K.purun(cells[pos.tp-1]); }
      await wait(700);
    }
  }
  die.remove();
  await talk(c, c.s('goal'));
  brd.remove(); c.ui.helper && c.ui.helper.classList.remove('k-hide');
  return {res:'すごろく ゴール'};
};

/* ---- 知らない遊び：steps をそのまま再生（items が並びで書いてある手だけ） ---- */
async function generic(c){
  for(const st of c.g.steps){
    if(c.timeUp()) break;
    const text = (c.g.say||{})[st.say] || st.say || '';
    const kind = st.kind || c.g.type;
    if(kind==='choose' && Array.isArray(st.items)) await choose(c, {text, items:st.items.map((x,i)=>Object.assign({id:x.id||'i'+i}, x)), answer: st.answer ?? null, hint:(c.g.say||{})[st.hint]});
    else if(kind==='record') await record(c, {text, optional:!!st.optional, skipLabel:st.skipLabel, maxSec:st.maxSec});
    else if(kind==='parentcheck' && Array.isArray(st.parentButtons)){ c.ui.say(text); await judge(c, {buttons:st.parentButtons.map(b=>b.label||String(b)).slice(0,2)}).promise; }
    else if(kind==='split') await Screens.split({practice:true});
    else if(text) await talk(c, text);
  }
  return {res:'やった'};
}

Play._parts = {talk, choose, record, judge, tapSlots, sortInto, kanaGrid};
})();
