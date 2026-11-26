/* 親の画面：関門 → 人を選ぶ → 今日／おこづかい帳／今日の言いかえ／時間の設定／書き出し
   - 親の画面は舞台（1024×768 の縮小）の外、#adult に出す。iPad 横は左に丸いタブ、スマホ縦は下にタブ
   - 鍵：関門を通ってから 15分まで。2分さわらない・アプリを離れる・子どもの画面へ出ると閉じる
   - 関門：間違えたら数を替える。3回まちがえたら 30秒から待つ（続くと長く）
   - 文：言葉の担当の文（S.*）はそのまま。足りない文は SP（strings_parent.js、新）
   - 画面に出す文字は、すべて esc() で逃がしてから入れる */
(function(){
const {el, esc} = Play;
const KJ = ['','一','二','三','四','五','六','七','八','九'];
const kanji = n => { const h = Math.floor(n/100), t = Math.floor(n/10)%10, o = n%10; return (h? (h===1?'':KJ[h])+'百' : '') + (t? (t===1?'':KJ[t])+'十' : '') + KJ[o]; };
const yen = n => `${Number(n||0).toLocaleString('ja-JP')}円`;
const md = s => { if(!s) return '—'; const [y,m,d] = String(s).split('-').map(Number); const w = '日月火水木金土'[new Date(y,m-1,d).getDay()]; return `${m}/${d}（${w}）`; };
const BN = {kangaeru:'かんがえる', okane:'おかね', kotoba:'ことば', kazu:'かず'};
const BIMG = {kangaeru:'castle.png', okane:'pigface.png', kotoba:'housewithgarden.png', kazu:'school.png'};
const BOXI = {tsukau:'shoppingbags.png', tameru:'jar.png', fuyasu:'seedling.png', wakeru:'wrappedgift.png'};
const TABI = {today:'desertisland.png', book:'pigface.png', iikae:'lightbulb.png', time:'alarmclock.png', data:'package.png'};
const PCOL = {papa:'#BFE6FF', mama:'#FFE0B0', jiji:'#D2F3B8', baba:'#EBD3FF'};
const GOAL_IMG = ['teddybear.png','kite.png','balloon.png','softicecream.png','soccerball.png','artistpalette.png','crayon.png','books.png','gamedie.png','lollipop.png','bicycle.png','rocket.png'];
const GIFT_QUICK = [1000, 3000, 5000, 10000];
const IDLE = 2*60*1000, MAXOPEN = 15*60*1000;
const root = () => document.getElementById('adult');

let okUntil = 0, lastAct = 0, tab = 'today', flash = null, picking = false, gateTimer = null;

/* ---- 関門の待ち時間（端末に残す。読みこみ直しても戻らない） ---- */
const GKEY = 'tanepiyo.gate';
let gmem = {fails:0, until:0, level:0};
function gload(){
  try { const g = JSON.parse(localStorage.getItem(GKEY) || 'null'); if(g && typeof g==='object') gmem = {fails:Math.min(9, Math.max(0, +g.fails||0)), until:Math.max(0, +g.until||0), level:Math.min(10, Math.max(0, +g.level||0))}; } catch(e){}
  if(gmem.until > Date.now() + 10*60*1000) gmem.until = Date.now() + 5*60*1000; // 時計を戻された時も、待ちは5分まで
  return gmem;
}
function gsave(g){ gmem = g; try { localStorage.setItem(GKEY, JSON.stringify(g)); } catch(e){} }
const waitSec = level => Math.min(300, 30 * Math.pow(2, level)); // 30 → 60 → 120 → 240 → 300秒

/* ---- 録音（IndexedDB tanepiyo-rec）を1つずつ消す・記録に無い物を消す ---- */
const RecDB = {
  open(){ return new Promise(res=>{ try { const r = indexedDB.open('tanepiyo-rec', 1); r.onupgradeneeded = ()=>{ try { r.result.createObjectStore('rec'); } catch(e){} }; r.onsuccess = ()=>res(r.result); r.onerror = ()=>res(null); r.onblocked = ()=>res(null); } catch(e){ res(null); } }); },
  async run(fn){ const d = await this.open(); if(!d) return; await new Promise(res=>{ try { const t = d.transaction('rec','readwrite'); fn(t.objectStore('rec')); t.oncomplete = t.onerror = t.onabort = ()=>res(); } catch(e){ res(); } }); try { d.close(); } catch(e){} },
  del(ids){ return this.run(s=>ids.forEach(i=>s.delete(i))); },
  keepOnly(keep){ return this.run(s=>{ const q = s.getAllKeys(); q.onsuccess = ()=>{ for(const k of q.result) if(!keep.has(k)) s.delete(k); }; }); }
};

/* ---- やさしい確認の窓（ブラウザの灰色の窓は使わない） ---- */
function dlg(o){
  return new Promise(resolve=>{
    const r = root(); if(!r) return resolve(null);
    const w = el(`<div class="a-dlg-back" role="dialog" aria-modal="true" aria-labelledby="dlgt"><div class="a-dlg ${o.tone||''}">
      <div class="a-dlg-h"><img src="img/${esc(o.icon||'chickf.png')}" alt=""><div class="a-dlg-t" id="dlgt">${esc(o.title||'')}</div></div>
      ${o.body?`<p class="a-dlg-b">${esc(o.body)}</p>`:''}${o.html||''}
      <div class="a-dlg-ng" role="alert"></div>
      <div class="a-dlg-btns">${o.buttons.map(b=>`<button class="a-btn ${b.kind||'ghost'}" data-v="${esc(b.v)}">${esc(b.t)}</button>`).join('')}</div>
    </div></div>`);
    r.appendChild(w);
    const done = v => { w.remove(); resolve(v); };
    w.addEventListener('click', e=>{ if(e.target===w) done(null); });
    w.querySelectorAll('.a-dlg-btns [data-v]').forEach(b=>b.addEventListener('click', ()=>{
      const v = b.dataset.v;
      if(o.check && v==='ok'){ const err = o.check(w); if(err){ w.querySelector('.a-dlg-ng').textContent = err; return; } }
      done(v);
    }));
    if(o.onOpen) o.onOpen(w);
    const f = w.querySelector('input,[data-v="ok"]'); if(f) setTimeout(()=>{ try { f.focus({preventScroll:true}); } catch(e){} }, 30);
  });
}

const Parent = window.Parent = {
  who: null,
  ok(){ const t = Date.now(); return t < okUntil && t - lastAct < IDLE; },
  touch(){ if(Date.now() < okUntil) lastAct = Date.now(); },
  lock(){ okUntil = 0; lastAct = 0; this.who = null; },
  /* 鍵が閉まった：子どもの画面（はじめ）へ */
  expire(){ this.lock(); App.go('start'); },
  close(){
    clearInterval(gateTimer); gateTimer = null;
    const r = root(); if(r){ r.innerHTML = ''; r.hidden = true; r.className = 'adult'; }
    document.body.classList.remove('adult-on', 'gate-on');
  },
  isG(){ return !!(this.who && (this.who.id==='jiji' || this.who.id==='baba')); },
  kw(t){ return this.isG() ? String(t).replace(/お子さん/g, 'お孫さん') : String(t); },

  /* ---------- 関門：3けたの漢数字を数字で入れる（5歳には解けない） ---------- */
  gate(){
    if(this.ok()){ App.go('parent'); return; }
    V.say(S.gate_kid);
    const r = root(); this.close(); r.hidden = false; document.body.classList.add('gate-on');
    let n = 0, v = '';
    const m = el(`<div class="gate" role="dialog" aria-modal="true" aria-labelledby="gtt"><div class="gate-card">
      <div class="g-left">
        <div class="g-head"><div class="g-piyo" data-piyo></div><div><div class="g-t" id="gtt">${esc(S.gate_title)}</div><div class="g-q">${esc(S.gate_q)}</div></div></div>
        <div class="g-k" aria-live="polite"></div><div class="g-in" id="gin" aria-label="入力した数"></div><div class="g-ng" id="gng" role="status"></div>
      </div>
      <div class="g-pad">${[1,2,3,4,5,6,7,8,9].map(d=>`<button class="gk" data-d="${d}">${d}</button>`).join('')}<button class="gk sub" data-d="c">${esc(S.gate_clear)}</button><button class="gk" data-d="0">0</button><button class="gk sub" data-d="x">${esc(S.gate_back)}</button></div>
    </div></div>`);
    r.appendChild(m); K.hydrate(m);
    const kEl = m.querySelector('.g-k'), inp = m.querySelector('#gin'), ng = m.querySelector('#gng');
    const fresh = () => { let k; do { k = 100 + Math.floor(Math.random()*900); } while(k===n); n = k; kEl.textContent = kanji(n); v = ''; inp.textContent = ''; };
    const locked = () => gload().until > Date.now();
    const paint = () => {
      const g = gload(), left = Math.ceil((g.until - Date.now())/1000);
      const on = left > 0;
      m.classList.toggle('wait', on);
      m.querySelectorAll('.gk:not([data-d="x"])').forEach(b=>{ b.disabled = on; });
      if(on){ ng.textContent = SP.gate_wait(left); kEl.textContent = '・・・'; }
      else if(m.classList.contains('was-wait')){ m.classList.remove('was-wait'); ng.textContent = ''; fresh(); }
      if(on) m.classList.add('was-wait');
    };
    fresh(); paint();
    gateTimer = setInterval(()=>{ if(!m.isConnected){ clearInterval(gateTimer); return; } paint(); }, 1000);
    m.querySelectorAll('.gk').forEach(b=>b.addEventListener('click', ()=>{
      const d = b.dataset.d;
      if(d==='x'){ this.close(); return; }
      if(locked()) return paint();
      if(d==='c'){ v = ''; inp.textContent = ''; return; }
      if(v.length>=3) return;
      v += d; inp.textContent = v; ng.textContent = '';
      if(v.length<3) return;
      if(+v===n){
        gsave({fails:0, until:0, level:0});
        okUntil = Date.now() + MAXOPEN; lastAct = Date.now(); this.who = null;
        this.close(); App.go('parent');
        return;
      }
      const g = gload(); g.fails++;
      if(g.fails >= 3){ g.until = Date.now() + waitSec(g.level)*1000; g.level = Math.min(10, g.level+1); g.fails = 0; gsave(g); v = ''; inp.textContent = ''; paint(); return; }
      gsave(g);
      inp.classList.add('shake'); setTimeout(()=>inp.classList.remove('shake'), 400);
      ng.textContent = S.gate_ng.split('。')[0] + '。' + SP.gate_new;
      setTimeout(fresh, 350);
    }));
  },

  /* ---------- 画面の組み立て ---------- */
  show(){
    if(!this.ok()){ App.go('start'); setTimeout(()=>this.gate(), 50); return; }
    Money.accrue();
    const r = root();
    const keep = (r.querySelector('#pbody')||{}).scrollTop || 0, keepTab = r.dataset.tab;
    r.hidden = false; r.className = 'adult'; document.body.classList.add('adult-on'); document.body.classList.remove('gate-on');
    if(!this.who){
      r.innerHTML = `<div class="parentscr a-whoscr"><div class="a-who-in">
        <div class="a-who-piyo" data-piyo></div>
        <h1 class="p-wt">${esc(S.p_who)}</h1><p class="a-who-sub">${esc(SP.who_sub)}</p>
        <div class="p-people">${S.p_people.map(p=>`<button class="p-person" data-id="${esc(p.id)}" style="--pc:${PCOL[p.id]||'#EAF6FF'}"><span class="pp-i"><img src="img/${esc(p.img)}" alt=""></span><span class="pp-n">${esc(p.name)}</span></button>`).join('')}</div>
        <button class="a-btn ghost a-who-back" id="pback"><img src="img/chickf.png" alt="">${esc(S.p_back_child)}</button>
        <p class="a-lock">${esc(SP.lock_note)}</p></div></div>`;
      K.hydrate(r);
      r.querySelectorAll('.p-person').forEach(b=>b.addEventListener('click', ()=>{
        if(!this.ok()) return this.expire();
        this.who = S.p_people.find(p=>p.id===b.dataset.id) || null; Store.state.adult = this.who && this.who.id; Store.save(); flash = null; this.show();
      }));
      r.querySelector('#pback').addEventListener('click', ()=>this.leave());
      return;
    }
    const big = Store.state.settings.bigFor.includes(this.who.id);
    r.classList.toggle('big', big);
    const now = new Date();
    r.innerHTML = `<div class="parentscr a-app">
      <header class="a-top">
        <div class="a-deco" aria-hidden="true"><img class="a-isle" src="img/desertisland.png" alt=""><div class="a-piyo" data-piyo></div></div>
        <div class="a-title"><div class="a-date">${md(Store.ymd(now))}</div><h1>${esc(S.p_tabs[tab])}</h1></div>
        <div class="a-sp"></div>
        <button class="a-chip a-whobtn" id="pwho" aria-label="${esc(SP.change_person)}"><img src="img/${esc(this.who.img)}" alt=""><span>${esc(SP.watching(this.who.name))}</span></button>
        <button class="a-chip a-big ${big?'on':''}" data-act="big" aria-pressed="${big}" aria-label="${esc(big?SP.big_off:SP.big_on)}"><b>Aa</b><span>${esc(big?SP.big_off:SP.big_on)}</span></button>
        <button class="a-back" id="pback"><img src="img/chickf.png" alt=""><span>${esc(S.p_back_child)}</span></button>
      </header>
      <nav class="a-rail" aria-label="タブ">${Object.entries(S.p_tabs).map(([k,v])=>`<button class="p-tab ${k===tab?'on':''}" data-t="${k}" ${k===tab?'aria-current="page"':''}><span class="ti"><img src="img/${TABI[k]}" alt="">${k==='book'&&Money.needsParent()?'<i class="a-badge"></i>':''}</span><span class="tl">${esc(v)}</span></button>`).join('')}</nav>
      <main class="a-main" id="pbody">${flash?`<div class="p-flash ${flash.kind}" role="status"><img src="img/${flash.kind==='ng'?'thinkingface.png':'sparkles.png'}" alt=""><span>${esc(flash.t)}</span><span class="x" aria-hidden="true">×</span></div>`:''}<div class="a-inner a-${tab}">${this[tab]()}</div></main>
    </div>`;
    r.dataset.tab = tab;
    flash = null;
    K.hydrate(r);
    r.querySelectorAll('.p-tab[data-t]').forEach(b=>b.addEventListener('click', ()=>{ if(!this.ok()) return this.expire(); tab = b.dataset.t; flash = null; this.show(); }));
    r.querySelector('#pback').addEventListener('click', ()=>this.leave());
    r.querySelector('#pwho').addEventListener('click', ()=>{ if(!this.ok()) return this.expire(); this.who = null; this.show(); });
    const fl = r.querySelector('.p-flash'); if(fl) fl.addEventListener('click', ()=>fl.remove());
    const body = r.querySelector('#pbody');
    if(keepTab===tab) body.scrollTop = keep;
    this.bind(r);
  },
  leave(){ this.lock(); App.go('start'); },
  /* 結果の知らせ：成功は緑、うまくいかない時は赤。次に押すまで消えない */
  say(msg, kind='ok'){ flash = {t:msg, kind}; this.show(); },
  ng(msg){ this.say(msg, 'ng'); },

  /* ---------- 今日 ---------- */
  today(){
    const st = Store.state, day = Store.day(), set = st.settings;
    const notes = [];
    if(Store.clockBack) notes.push(note('info', 'alarmclock.png', '', SP.clock_back(md(Store.clockBack)), ''));
    for(const e of Money.unpaid()) notes.push(note('green', 'redapple.png', e.kind==='special' ? 'とくべつな利息の日' : '利息の日',
      S.p_ack_interest(md(e.due), Number(e.amount).toLocaleString('ja-JP')),
      `<button class="a-btn green" data-act="pay" data-id="${esc(e.id)}">${yen(e.amount)}を払った</button>`,
      `ふやすの箱 ${yen(e.base)} × ${e.kind==='special'?'週5%（とくべつな りそく）':'月1%'} ＝ ${yen(e.amount)}（円未満切り捨て）`));
    notes.push(...this.splitNotes());
    if(Money.toShow().length) notes.push(note('green', 'deciduoustree.png', '', this.kw('払った利息を、お子さんと一緒に見ますか？'), `<button class="a-btn blue" data-act="goreward">子どもの画面で見る</button>`));
    const tips = [...new Set(day.log.map(l=>l.id))].map(id=>Play.game(id)).filter(g=>g&&g.parentTip);
    const madaL = Object.entries(st.mada);
    const likes = st.likes.slice(-5).reverse();
    const album = st.album.slice(-8).reverse();
    const bs = [...new Set(day.log.map(l=>l.b).filter(b=>BN[b]))];
    const curSession = st.session && st.session.date===Store.ymd();
    return `${notes.join('')}
    <section class="a-card hero">
      <div class="hero-n"><div class="k-lab">${esc(SP.today_count)}</div><div class="k-big"><b>${day.started}</b><span>回</span></div>
        <div class="k-sub">${esc(SP.today_max(set.perDay))}・${esc(SP.today_total(st.totals.sessions))}</div></div>
      <div class="hero-b">${bs.length ? bs.map(b=>`<div class="bchip ${b}"><img src="img/${BIMG[b]}" alt=""><span>${esc(BN[b])}</span></div>`).join('') : `<div class="a-empty"><div class="e-piyo" data-piyo></div><p>${esc(SP.today_empty)}</p></div>`}</div>
      <div class="a-row">${set.perDay>=2 && day.started>=1 && !day.extra ? `<button class="a-btn blue" data-act="extra">今日もう1回を許す</button>` : day.extra ? '<span class="a-tag ok">今日は2回目を許可済み</span>' : ''}
      ${curSession ? `<button class="a-btn ghost" data-act="endsession">いまの回を終える</button>` : ''}</div>
    </section>
    <section class="a-card"><h3><img src="img/footprints.png" alt="">今日やったこと</h3>${day.log.length ? `<ol class="tl">${day.log.map(l=>`<li class="tl-i ${esc(l.b)}"><span class="tl-t">${esc(l.t)}</span><span class="tl-ic"><img src="img/${BIMG[l.b]||'star.png'}" alt=""></span><span class="tl-m"><b>${esc(l.title)}</b><small>${esc(BN[l.b]||'')}${l.res?`・${esc(l.res)}`:''}</small></span></li>`).join('')}</ol><p class="mut">${esc(SP.today_note)}</p>` : `<p class="mut">${esc(SP.none)}</p>`}</section>
    ${tips.length ? `<section class="a-card"><h3><img src="img/speechballoon.png" alt="">今日の一言（話のきっかけ）</h3>${tips.map(g=>`<p class="tip"><b>${esc(g.name)}</b>${esc(this.kw(g.parentTip))}</p>`).join('')}</section>` : ''}
    <section class="a-card"><h3><img src="img/package.png" alt="">「まだ」の箱 →「できた」の箱</h3>${madaL.length ? `
      <div class="md2"><div class="md-col"><div class="md-h">まだ</div>${madaL.filter(([k,v])=>!v.done).map(([k,v])=>`<div class="md-i"><img src="img/${Play.efile(v.emoji)}" alt=""><span>${esc(k)}</span><button class="a-btn sm blue" data-act="dekita" data-id="${esc(k)}">できた へ</button></div>`).join('') || `<p class="mut">なし</p>`}</div>
      <div class="md-col ok"><div class="md-h">できた</div>${madaL.filter(([k,v])=>v.done).map(([k,v])=>`<div class="md-i"><img src="img/${Play.efile(v.emoji)}" alt=""><span>${esc(k)}<small>${md(v.doneAt)}</small></span></div>`).join('') || `<p class="mut">なし</p>`}</div></div>` : `<p class="mut">${esc(SP.none)}</p>`}</section>
    <section class="a-card"><h3><img src="img/studiomicrophone.png" alt="">アルバム（録音は この端末の中だけ）</h3>${album.length ? `<div class="alb">${album.map(a=>`<div class="alb-i"><div class="alb-ims">${a.emojis.slice(0,3).map(e=>`<img src="img/${Play.efile(e)}" alt="">`).join('') || '<img src="img/star.png" alt="">'}</div>
        <div class="alb-t"><small>${md(a.date)}</small><b>${esc(a.title)}</b><span>${esc(a.labels.join('・'))}</span></div>
        <div class="alb-b">${a.recs.map((r,i)=>`<button class="a-btn sm blue" data-act="playrec" data-id="${esc(r)}">▶ 声${i+1}</button><button class="a-btn sm soft" data-act="recdel" data-id="${esc(r)}">${esc(SP.rec_del)}</button>`).join('')}</div></div>`).join('')}</div>` : `<p class="mut">${esc(SP.none)}</p>`}
      <p class="mut">はてなの星：今までの合計 ${st.stars.length}こ</p></section>
    ${likes.length ? `<section class="a-card"><h3><img src="img/sparklingheart.png" alt="">すきなこと</h3><div class="a-row">${likes.map(l=>`<span class="a-tag">${md(l.date)} ${esc(l.name)}</span>`).join('')}</div></section>` : ''}`;
  },
  /* 1000円：まだ分けていない →「いっしょに分ける」。分けたが本物の箱がまだ →「本物の箱に入れた」 */
  splitNotes(){
    const out = [], p = Money.pending();
    if(p) out.push(note('orange', 'coin.png', '', this.kw(S.p_ack_split), `<button class="a-btn blue" data-act="gosplit">いっしょに分ける</button>`));
    for(const a of Ledger.notReal().slice(-3)){
      const chips = Store.BOXES.filter(b=>a.split[b]).map(b=>`<span class="bx ${b}"><img src="img/${BOXI[b]}" alt="">${esc(S.box[b])} ${yen(a.split[b])}</span>`).join('');
      out.push(note('orange', 'coin.png', SP.real_t(md(a.splitAt), yen(a.amount)), SP.real_b, `<button class="a-btn green" data-act="realok" data-id="${esc(a.id)}">${esc(SP.real_ok)}</button>`, '', `<div class="bxs">${chips}</div>`));
    }
    return out;
  },

  /* ---------- おこづかい帳 ---------- */
  book(){
    const m = Money.m, nx = Money.next(), goal = m.goal, w = Money.weeklyAmount();
    const unpaid = Money.unpaid();
    const today = Store.ymd();
    let dots = '';
    if(m.bankStart && Money.isSpecial()){
      const paid = new Set(m.interest.filter(e=>e.paidAt).map(e=>e.due));
      dots = `<div class="wk" aria-label="${esc(SP.week_dots(Money.weekOf()))}">${Array.from({length:12}, (_, i)=>{ const due = Money.addDays(m.bankStart, 7*(i+1)); const c = paid.has(due) ? 'w-fruit' : due <= today ? 'w-done' : (nx && nx.due===due ? 'w-next' : ''); return `<i class="wd ${c}">${c==='w-fruit'?'<img src="img/redapple.png" alt="">':''}</i>`; }).join('')}</div><p class="mut">${esc(SP.week_dots(Money.weekOf()))}</p>`;
    }
    const goalPct = goal && goal.price ? Math.min(100, Math.round(m.boxes.tameru / goal.price * 100)) : 0;
    const a3 = Store.state.settings.age<=3;
    const shownB = a3 ? Store.BOXES.filter(b=>b==='tsukau'||b==='tameru'||m.boxes[b]>0) : Store.BOXES;
    const showBank = !a3 || m.boxes.fuyasu>0 || m.interest.length>0;
    return `<section class="boxes4 n${shownB.length}">${shownB.map(b=>`<div class="boxcard ${b}"><span class="bi"><img src="img/${BOXI[b]}" alt=""></span><span class="bl">${esc(S.box[b])}</span><b class="ba">${yen(m.boxes[b])}</b></div>`).join('')}</section>
    <section class="a-card"><h3><img src="img/coin.png" alt="">毎週の${yen(w)}</h3>
      <p>${esc(SP.weekly_note)}</p>
      <p><span class="a-tag ${Money.givenThisWeek()?'ok':''}">${esc(Money.givenThisWeek()?SP.given_yes:SP.given_no)}</span></p>
      ${this.splitNotes().join('')}
      <div class="a-row"><button class="a-btn blue" data-act="give">${yen(w)}を渡した</button>
        <button class="a-btn ghost" data-act="gift"><img src="img/partypopper.png" alt="">${esc(SP.gift_t)}</button></div></section>
    ${a3 ? `<p class="mut a3note">${esc(SP.age3_note)}</p>` : ''}
    ${showBank ? `<section class="a-card bank"><h3><img src="img/seedling.png" alt="">家族銀行（ふやす）</h3>
      ${a3 ? '' : `<p>${esc(S.p_special_rule)}</p>`}
      ${m.bankStart ? dots + (Money.isSpecial() ? '' : `<p>${esc(SP.bank_normal)}</p>`) : `<p class="mut">${esc(SP.bank_not_yet)}</p>`}
      <div class="stats"><div class="stat"><small>${esc(SP.paid_total)}</small><b>${yen(Money.paidTotal())}</b></div>
        <div class="stat"><small>${esc(SP.next_interest)}</small><b>${nx ? md(nx.due) : '—'}</b>${nx ? `<span>${esc(SP.estimate(yen(nx.estimate)))}</span>` : ''}</div>
        <div class="stat"><small>始めた日</small><b>${md(m.bankStart)}</b></div></div>
      ${unpaid.map(e=>note('green', 'redapple.png', md(e.due), `ふやすの箱 ${yen(e.base)} × ${e.kind==='special'?'週5%':'月1%'} ＝ ${yen(e.amount)}`, `<button class="a-btn green" data-act="pay" data-id="${esc(e.id)}">${yen(e.amount)}を払った</button>`)).join('')}
      ${Money.toShow().length ? `<div class="a-row"><button class="a-btn blue" data-act="goreward">子どもの画面で見る（実がなる）</button></div>` : ''}</section>` : ''}
    <section class="a-card"><h3><img src="img/${goal?esc(goal.img):'teddybear.png'}" alt="">${esc(SP.goal_t)}</h3>
      ${goal ? `<div class="a-goal"><div class="a-goal-t"><b>${esc(goal.name)}</b><span>${yen(m.boxes.tameru)} / ${yen(goal.price)}</span></div><div class="a-bar"><i style="width:${goalPct}%"></i></div></div>` : ''}
      <div class="a-form"><label>名前<input id="gname" maxlength="16" value="${esc(goal?goal.name:'')}" placeholder="${esc(SP.goal_ph_name)}" autocomplete="off"></label>
      <label>値段（円）<input id="gprice" type="number" inputmode="numeric" min="100" max="1000000" step="100" value="${goal?goal.price:''}" placeholder="${esc(SP.goal_ph_price)}"></label></div>
      <div class="p-imgs">${GOAL_IMG.map(f=>`<button class="p-img ${goal&&goal.img===f?'on':''}" data-img="${f}" aria-pressed="${!!(goal&&goal.img===f)}"><img src="img/${f}" alt=""></button>`).join('')}</div>
      <div class="a-row"><button class="a-btn blue" data-act="goal">ほしいものを決める</button>${goal?'<button class="a-btn soft" data-act="goalclear">消す</button>':''}</div></section>
    <section class="a-card"><h3><img src="img/shoppingbags.png" alt="">${esc(SP.spend_t)}</h3>
      <div class="a-boxsel" role="radiogroup" aria-label="箱">${Store.BOXES.map((b,i)=>`<button class="bsel ${b} ${i===0?'on':''}" data-box="${b}" role="radio" aria-checked="${i===0}"><img src="img/${BOXI[b]}" alt="">${esc(S.box[b])}</button>`).join('')}</div>
      <input type="hidden" id="sbox" value="tsukau">
      <div class="a-form"><label>金額（円）<input id="samt" type="number" inputmode="numeric" min="1" max="1000000"></label><label>メモ<input id="smemo" maxlength="30" autocomplete="off"></label></div>
      <div class="a-row"><button class="a-btn blue" data-act="spend">記録する</button></div></section>
    <section class="a-card"><h3><img src="img/openbook.png" alt="">${esc(SP.rec_t)}</h3>${this.records()}</section>`;
  },
  records(){
    const L = Ledger.list().slice(0, 40), m = Money.m;
    const row = (x) => {
      let ic, t, sub = [`${md(x.date)}`, x.by ? esc(x.by) : ''], extra = '', undo = true;
      if(x.kind==='give'){ ic = 'coin.png'; t = `${SP.r_give} ${yen(x.amount)}`;
        extra = x.split ? `<div class="bxs">${Store.BOXES.filter(b=>x.split[b]).map(b=>`<span class="bx ${b}">${esc(S.box[b])} ${yen(x.split[b])}</span>`).join('')}${x.realAt?'':`<span class="a-tag warn">${esc(SP.r_notreal)}</span>`}</div>` : `<span class="a-tag warn">${esc(SP.r_notsplit)}</span>`;
        if(x.feel) sub.push(esc(x.feel)); }
      else if(x.kind==='gift'){ ic = 'partypopper.png'; t = `${SP.r_gift} ${yen(x.amount)}`; sub.push(`「${esc(S.box[x.box])}」へ`); if(x.memo) sub.push(esc(x.memo)); }
      else if(x.kind==='spend'){ ic = BOXI[x.box]; t = `${SP.r_spend} ${yen(x.amount)}`; sub.push(`「${esc(S.box[x.box])}」から`); if(x.memo) sub.push(esc(x.memo)); }
      else { ic = 'redapple.png'; t = `${SP.r_interest} ${yen(x.amount)}`; sub.splice(0, 1, `${md(x.due)}の分（${yen(x.base)} × ${x.special?'週5%':'月1%'}）`); if(x.paid) sub.push('払った'); else { extra = `<span class="a-tag warn">${esc(SP.r_unpaid)}</span>`; undo = false; } }
      return `<li class="rr ${x.kind}"><span class="rr-ic"><img src="img/${ic}" alt=""></span><span class="rr-m"><b>${esc(t)}</b><small>${sub.filter(Boolean).join('・')}</small>${extra}</span>${undo?`<button class="a-btn sm soft" data-act="undo" data-k="${x.kind}" data-id="${esc(x.id)}">${esc(SP.undo)}</button>`:''}</li>`;
    };
    const und = m.undone.slice(-10).reverse();
    return (L.length ? `<ul class="rl">${L.map(row).join('')}</ul>` : `<p class="mut">${esc(SP.none)}</p>`) +
      (und.length ? `<details class="a-more"><summary>${esc(SP.r_undone)}（${und.length}）</summary><ul class="rl mutd">${und.map(u=>`<li class="rr"><span class="rr-m"><b>${esc({give:SP.r_give, gift:SP.r_gift, spend:SP.r_spend, interest:SP.r_interest}[u.kind]||'')} ${yen(u.amount)}</b><small>${md(u.what)}の記録・${md(u.date)} ${esc(u.by)} が取り消し</small></span></li>`).join('')}</ul></details>` : '');
  },

  /* ---------- 今日の言いかえ（当時の常識 → 今の常識：オーナーの決定 2026-11-26。全員同じ札。中の文・理由・数字・問いは変えない） ---------- */
  iikae(){
    const L = window.IIKAE || [];
    const dayNo = Math.floor(Store.parseYmd(Store.ymd()).getTime()/86400000);
    const c = L[((dayNo % L.length)+L.length)%L.length];
    const g = this.isG();
    if(!c) return `<p class="mut">${esc(SP.none)}</p>`;
    const nums = s => esc(s).replace(/(\d[\d.,]*%)/g, '<b class="a-num">$1</b>');
    return `<section class="iikae">
      <div class="ik-pillar"><img src="img/lightbulb.png" alt="">${esc(c.pillar)}</div>
      <div class="ik-pair">
        <div class="ik-old"><small class="ik-lab">${esc(SP.ik_old)}</small><div class="ik-say">${esc(c.old)}</div><p class="ik-why">${esc(c.why)}</p></div>
        <div class="ik-arrow" aria-hidden="true"><span>→</span></div>
        <div class="ik-new"><small class="ik-lab">${esc(SP.ik_new)}</small><div class="ik-say">${esc(c.now)}</div><p class="ik-fact">${nums(c.fact)}</p></div>
      </div>
      <div class="ik-q"><img src="img/speechballoon.png" alt=""><span>${esc(g ? c.qG : c.q)}</span></div></section>`;
  },

  /* ---------- 時間の設定 ---------- */
  time(){
    const s = Store.state.settings;
    const opt = (key, vals, label) => `<div class="p-set"><div class="ps-l">${label}</div><div class="seg" role="radiogroup">${vals.map(([v,t])=>`<button class="${s[key]===v?'on':''}" role="radio" aria-checked="${s[key]===v}" data-act="set" data-k="${key}" data-v="${v}">${t}</button>`).join('')}</div></div>`;
    const big = s.bigFor.includes(this.who.id);
    return `<section class="a-card">${opt('minutes', [[5,'5分'],[10,'10分'],[15,'15分']], '1回の長さ（遊び1つは2〜3分）')}
      ${opt('perDay', [[1,'1回'],[2,'2回（2回目は許した日だけ）']], '1日の回数')}
      ${opt('age', [[3,'3歳の簡単版'],[5,'5歳']], '年齢の段')}
      ${opt('voice', [[true,'声あり'],[false,'声なし']], esc(SP.voice_l))}
      ${opt('yomiLevel', [[1,'2もじ'],[2,'3もじ'],[3,'てんてん']], '「よめたら ひらく」の始めの段')}</section>
    <section class="a-card"><div class="p-set"><div class="ps-l">${esc(SP.big_l)}</div><div class="seg">${SP.big_v.map((t,i)=>`<button class="${(i===1)===big?'on':''}" data-act="big" data-v="${i}">${esc(t)}</button>`).join('')}</div></div></section>
    <section class="a-card"><div class="p-set"><div class="ps-l">${esc(this.kw('お子さんの名前（ひらがな。3歳版「もじの おうち」で使います。端末の中だけ）'))}</div>
        <div class="a-form"><label><input id="cname" maxlength="12" value="${esc(s.childName)}" placeholder="ひらがな" autocomplete="off"></label></div><div class="a-row"><button class="a-btn blue" data-act="cname">決める</button></div></div></section>`;
  },

  /* ---------- 書き出し・読み込み ---------- */
  data(){
    return `<section class="a-card"><h3><img src="img/package.png" alt="">${esc(SP.exp_t)}</h3><p>${esc(SP.exp_b)}</p>
      <p class="a-warn"><img src="img/locked.png" alt="">${esc(this.kw(SP.exp_warn))}</p>
      <label class="a-check"><input type="checkbox" id="noname"><span>${esc(SP.exp_noname)}</span></label>
      <div class="a-row"><button class="a-btn blue" data-act="export">${esc(SP.exp_btn)}</button></div>
      <details class="a-more" id="expd"><summary>${esc(SP.exp_text)}</summary><textarea id="exp" class="p-ta" readonly></textarea></details></section>
    <section class="a-card"><h3><img src="img/openbook.png" alt="">${esc(SP.imp_t)}</h3><p>${esc(SP.imp_b)}</p>
      <div class="a-file"><input id="impf" class="vh" type="file" accept="application/json,.json"><label for="impf" class="a-btn ghost" id="pickf"><img src="img/magnifyingglasstiltedleft.png" alt="">${esc(SP.file_pick)}</label><span id="fname" class="mut">${esc(SP.file_none)}</span></div>
      <p class="ps-l">${esc(SP.paste_open)}</p><textarea id="imp" class="p-ta" placeholder="${esc(SP.paste_ph)}"></textarea>
      <div class="a-row"><button class="a-btn blue" data-act="import">${esc(SP.imp_btn)}</button></div></section>
    <section class="a-card"><h3><img src="img/house.png" alt="">${esc(SP.dev_t)}</h3>
      <p>${Store.ok ? '保存できています（この端末の中だけ。外へは送りません）。' : esc(S.p_storage_ng)}</p>
      <p>${esc(SP.dev_only)}</p><p>${esc(S.p_home_add)}</p><p class="mut">${esc(SP.dev_share)}</p>
      <div class="a-row"><button class="a-btn danger" data-act="reset">${esc(SP.reset_btn)}</button></div></section>`;
  },

  doExport(){
    const r = root();
    const nn = r.querySelector('#noname');
    const txt = Store.export({noName: !!(nn && nn.checked)});
    const ta = r.querySelector('#exp'); if(ta) ta.value = txt;
    try { const u = URL.createObjectURL(new Blob([txt], {type:'application/json'})); const l = document.createElement('a'); l.href = u; l.download = `tanepiyo-${Store.ymd()}.json`; document.body.appendChild(l); l.click(); l.remove(); setTimeout(()=>URL.revokeObjectURL(u), 2000); } catch(e){}
    return txt;
  },

  bind(r){
    const by = this.who ? this.who.name : '';
    let goalImg = (Money.m.goal||{}).img || 'teddybear.png';
    r.querySelectorAll('.p-img').forEach(b=>b.addEventListener('click', ()=>{ goalImg = b.dataset.img; r.querySelectorAll('.p-img').forEach(x=>{ x.classList.toggle('on', x===b); x.setAttribute('aria-pressed', x===b); }); }));
    r.querySelectorAll('.bsel').forEach(b=>b.addEventListener('click', ()=>{ r.querySelector('#sbox').value = b.dataset.box; r.querySelectorAll('.bsel').forEach(x=>{ x.classList.toggle('on', x===b); x.setAttribute('aria-checked', x===b); }); }));
    const fi = r.querySelector('#impf');
    if(fi){
      r.querySelector('#pickf').addEventListener('click', ()=>{ picking = true; setTimeout(()=>{ picking = false; }, 120000); });
      fi.addEventListener('change', ()=>{ picking = false; this.touch(); const f = fi.files[0]; r.querySelector('#fname').textContent = f ? f.name.slice(0, 60) : SP.file_none; });
    }
    r.querySelectorAll('[data-act]').forEach(b=>b.addEventListener('click', async()=>{
      if(!this.ok()) return this.expire();
      this.touch();
      const a = b.dataset.act;
      if(a==='pay'){ const e = Money.pay(b.dataset.id, by); return e ? this.say(this.kw(`${yen(e.amount)}をふやす箱に入れました。実がなる所を、お子さんと一緒に見ますか？`)) : this.ng('払えませんでした。'); }
      if(a==='give'){
        if(Money.givenThisWeek()){
          const v = await dlg({icon:'coin.png', title:SP.give_again_t, body:SP.give_again_b, buttons:[{t:SP.cancel, v:'no'}, {t:SP.give_rec, v:'ok', kind:'blue'}]});
          if(!this.ok()) return this.expire();
          if(v!=='ok') return;
        }
        Money.give(by); return this.say(this.kw(SP.give_done(yen(Money.weeklyAmount()))));
      }
      if(a==='gift') return this.giftDlg(by);
      if(a==='realok'){ const x = Money.markReal(b.dataset.id); return x && x.realAt ? this.say(SP.real_done) : this.ng('記録が見つかりません。'); }
      if(a==='gosplit'){ App.go('split'); return; }
      if(a==='goreward'){ App.go('reward'); return; }
      if(a==='extra'){ Store.day().extra = true; Store.save(); return this.say('今日もう1回を許しました。'); }
      if(a==='endsession'){ Flow.toSleep(); return; }
      if(a==='dekita'){ const x = Store.state.mada[b.dataset.id]; if(x){ x.done = true; x.doneAt = Store.ymd(); Store.save(); } return this.say('「できた」の箱へ移しました。'); }
      if(a==='playrec'){ const ok = await Rec.play(b.dataset.id); if(!ok) this.ng(SP.rec_gone); return; }
      if(a==='recdel'){
        const v = await dlg({icon:'studiomicrophone.png', title:SP.rec_del_t, body:SP.rec_del_b, buttons:[{t:SP.cancel, v:'no'}, {t:SP.rec_del, v:'ok', kind:'danger'}]});
        if(!this.ok()) return this.expire(); if(v!=='ok') return;
        const rid = b.dataset.id;
        for(const al of Store.state.album) al.recs = al.recs.filter(x=>x!==rid);
        Store.save(); await RecDB.del([rid]); return this.say(SP.rec_deleted);
      }
      if(a==='goal'){
        const name = r.querySelector('#gname').value.trim().slice(0,16), price = Math.floor(Number(r.querySelector('#gprice').value));
        if(!name || !(price>=100) || price>1000000) return this.ng('名前と値段（100円以上・100万円まで）が入っていません。');
        Money.m.goal = {name, price, img:goalImg}; Store.save(); return this.say('ほしいものを決めました。');
      }
      if(a==='goalclear'){ Money.m.goal = null; Store.save(); return this.say('ほしいものを消しました。'); }
      if(a==='spend'){
        const box = r.querySelector('#sbox').value, amt = r.querySelector('#samt').value, memo = r.querySelector('#smemo').value.trim();
        const n = Math.floor(Number(amt));
        if(box==='fuyasu' && n>0 && n<=Money.m.boxes.fuyasu){
          const v = await dlg({icon:'seedling.png', title:SP.out_fuyasu_t, body:SP.out_fuyasu_b(yen(n)), buttons:[{t:SP.cancel, v:'no'}, {t:SP.out_fuyasu_ok, v:'ok', kind:'blue'}]});
          if(!this.ok()) return this.expire(); if(v!=='ok') return;
        }
        const err = Money.spend(box, amt, by, memo); return err ? this.ng(err.replace('金額を入れてください','金額が入っていません') + (err.includes('残高') ? `（「${S.box[box]}」は ${yen(Money.m.boxes[box])}）` : '')) : this.say('記録しました。');
      }
      if(a==='undo'){
        const v = await dlg({icon:'thinkingface.png', title:SP.undo_t, body:SP.undo_b, buttons:[{t:SP.cancel, v:'no'}, {t:SP.undo, v:'ok', kind:'blue'}]});
        if(!this.ok()) return this.expire(); if(v!=='ok') return;
        const err = Ledger.undo(b.dataset.k, b.dataset.id, by);
        return err ? this.ng(err==='short' ? SP.undo_short : err) : this.say(SP.undone);
      }
      if(a==='set'){ const k = b.dataset.k; let v = b.dataset.v; v = v==='true' ? true : v==='false' ? false : Number(v); Store.state.settings[k] = v; Store.save(); return this.say(SP.saved); }
      if(a==='big'){
        const L = Store.state.settings.bigFor, id = this.who.id, want = b.dataset.v!=null ? b.dataset.v==='1' : !L.includes(id);
        Store.state.settings.bigFor = want ? [...new Set([...L, id])] : L.filter(x=>x!==id);
        Store.save(); return tab==='time' ? this.say(SP.saved) : this.show();
      }
      if(a==='cname'){ const v = r.querySelector('#cname').value.replace(/[^ぁ-ゟ]/g,'').slice(0,12); Store.state.settings.childName = v; Store.save(); return v ? this.say('名前を決めました。') : this.ng('ひらがなの名前が入っていません。'); }
      if(a==='export'){
        const nn = !!(r.querySelector('#noname')||{}).checked, txt = this.doExport();
        this.say(SP.exp_done);
        const r2 = root(), ta = r2.querySelector('#exp'), c = r2.querySelector('#noname');
        if(ta) ta.value = txt; if(c) c.checked = nn;
        return;
      }
      if(a==='import'){
        let txt = r.querySelector('#imp').value.trim();
        const f = fi && fi.files[0];
        if(f){ if(f.size > Store.MAX_TEXT) return this.ng('ファイルが大きすぎます（1MBまで）。'); try { txt = await f.text(); } catch(e){ return this.ng('ファイルが読めませんでした。'); } }
        if(!txt) return this.ng(SP.imp_empty);
        if(txt.length > Store.MAX_TEXT) return this.ng('控えが大きすぎます（1MBまで）。');
        const v = await dlg({icon:'openbook.png', title:SP.imp_conf_t, body:SP.imp_conf_b, buttons:[{t:SP.cancel, v:'no'}, {t:SP.imp_btn, v:'ok', kind:'blue'}]});
        if(!this.ok()) return this.expire(); if(v!=='ok') return;
        const err = Store.import(txt);
        if(err) return this.ng(err);
        await RecDB.keepOnly(Store.recIds()); // 新しい記録に無い声の録音は消す
        return this.say(SP.imp_done);
      }
      if(a==='reset'){
        const v1 = await dlg({icon:'thinkingface.png', tone:'warm', title:SP.reset1_t, body:SP.reset1_b, buttons:[{t:SP.cancel, v:'no'}, {t:SP.reset1_exp, v:'exp', kind:'blue'}, {t:SP.reset1_next, v:'next', kind:'soft'}]});
        if(!this.ok()) return this.expire();
        if(v1==='exp'){ this.doExport(); return this.say(SP.exp_done); }
        if(v1!=='next') return;
        const v2 = await dlg({icon:'thinkingface.png', tone:'warm', title:SP.reset2_t, body:SP.reset2_b, buttons:[{t:SP.cancel, v:'no'}, {t:SP.reset2_ok, v:'ok', kind:'danger'}]});
        if(!this.ok()) return this.expire(); if(v2!=='ok') return;
        Store.reset(); await Rec.clear(); return this.say(SP.reset_done);
      }
    }));
  },

  /* お年玉・お祝い：金額とどの箱かを選ぶ */
  async giftDlg(by){
    let box = 'tameru';
    const html = `<div class="a-form one"><label>${esc(SP.gift_amt)}<input id="gfa" type="number" inputmode="numeric" min="1" max="1000000" step="1"></label></div>
      <div class="a-row quick">${GIFT_QUICK.map(n=>`<button class="a-tag btnlike" data-q="${n}">${yen(n)}</button>`).join('')}</div>
      <div class="ps-l">${esc(SP.gift_box)}</div>
      <div class="a-boxsel" role="radiogroup">${Store.BOXES.map(b=>`<button class="bsel ${b} ${b===box?'on':''}" data-box="${b}" role="radio" aria-checked="${b===box}"><img src="img/${BOXI[b]}" alt="">${esc(S.box[b])}</button>`).join('')}</div>
      <p class="mut gf-note" hidden>${esc(SP.gift_fuyasu)}</p>
      <div class="a-form one"><label>${esc(SP.gift_memo)}<input id="gfm" maxlength="30" autocomplete="off"></label></div>`;
    const v = await dlg({icon:'partypopper.png', title:SP.gift_t, body:SP.gift_lead, html, buttons:[{t:SP.cancel, v:'no'}, {t:SP.give_rec, v:'ok', kind:'blue'}],
      onOpen: w => {
        w.querySelectorAll('[data-q]').forEach(q=>q.addEventListener('click', ()=>{ w.querySelector('#gfa').value = q.dataset.q; }));
        w.querySelectorAll('.bsel').forEach(x=>x.addEventListener('click', ()=>{ box = x.dataset.box; w.querySelectorAll('.bsel').forEach(y=>{ y.classList.toggle('on', y===x); y.setAttribute('aria-checked', y===x); }); w.querySelector('.gf-note').hidden = box!=='fuyasu'; }));
      },
      check: w => {
        const n = Math.floor(Number(w.querySelector('#gfa').value));
        if(!(n>=1)) return '金額が入っていません。';
        if(n > Store.MAX_YEN) return '1回に記録できるのは100万円までです。';
        this._gift = {n, memo: w.querySelector('#gfm').value.trim()};
        return null;
      }});
    if(!this.ok()) return this.expire();
    if(v!=='ok' || !this._gift) return;
    const {n, memo} = this._gift; this._gift = null;
    const err = Ledger.gift(by, n, box, memo);
    return err ? this.ng(err) : this.say(SP.gift_done(yen(n), S.box[box]));
  }
};

/* 知らせの札（今日・おこづかい帳の上） */
function note(tone, icon, title, body, btns, small, extra){
  return `<div class="p-note ${tone}"><span class="n-ic"><img src="img/${icon}" alt=""></span><div class="n-m">${title?`<b>${esc(title)}</b>`:''}<p>${esc(body)}</p>${small?`<small>${esc(small)}</small>`:''}${extra||''}</div>${btns?`<div class="n-b">${btns}</div>`:''}</div>`;
}

/* ---- 鍵：さわった時に延ばす。2分さわらない・アプリを離れたら閉じる ---- */
const act = () => { if(document.body.dataset.scr==='parent') Parent.touch(); };
['pointerdown','keydown','input','wheel'].forEach(ev=>document.addEventListener(ev, act, {passive:true, capture:true}));
setInterval(()=>{ if(document.body.dataset.scr==='parent' && !Parent.ok()) Parent.expire(); }, 5000);
document.addEventListener('visibilitychange', ()=>{
  if(document.visibilityState==='hidden' && !picking){ const open = document.body.dataset.scr==='parent'; Parent.lock(); if(open) App.go('start'); else Parent.close(); }
});
addEventListener('pagehide', ()=>{ if(!picking) Parent.lock(); });
addEventListener('pageshow', e=>{ if(e.persisted && !Parent.ok() && document.body.dataset.scr==='parent') App.go('start'); });
})();
