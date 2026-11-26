/* 状態の保存（localStorage）。読めない・書けない時も落ちない */
(function(){
const KEY = 'tanepiyo.v1';
const BOXES = ['tsukau','tameru','fuyasu','wakeru'];
const PEOPLE = ['papa','mama','jiji','baba'];
const MAX_YEN = 1000000;          // 箱・記録1つの上限（100万円）
const MAX_TEXT = 1000000;         // 読み込みの上限（1MB）
const BAD_KEYS = ['__proto__','constructor','prototype'];

const pad = n => String(n).padStart(2,'0');
const ymd = (d=new Date()) => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const parseYmd = s => { const [y,m,d] = String(s).split('-').map(Number); return new Date(y, (m||1)-1, d||1); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,7);

function defaults(){
  return {
    app: 'tanepiyo', version: 1,
    world: 'island',               // 世界観（今回は島だけ。記録とは切り離す）
    settings: { minutes: 10, perDay: 2, age: 5, voice: true, childName: '', yomiLevel: 1,
                bigFor: ['jiji','baba'] },   // 親の画面の文字を大きくする人
    adult: null,                   // いま親の画面を開いている人
    lastSeen: null,                // 前に開いた日（端末の日付が戻った時に知らせる）
    days: {},                      // 'YYYY-MM-DD' → {started, finished, extra, log:[]}
    session: null,                 // 進行中の1回
    played: {},                    // 遊びのid → {n, last}
    mada: {},                      // 「まだ」の箱 ラベル → {title, emoji, since, done, doneAt}（できたへ移すのは親）
    stars: [],                     // はてなの ほし {date, label, checked:null|'yes'|'mada'}
    album: [],                     // アルバム {id, date, kind, title, emojis:[], labels:[], recs:[]}（録音の中身は IndexedDB）
    yomi: { mix: 0 },              // よめたら ひらく：次の回に混ぜる段（+1 / -1 / 0）
    likes: [],                     // 好きなこと（思想の「すき」を選んだ記録）
    residents: 0,                  // 島に来た住人の数（学習で増える。お金とは無関係）
    totals: { sessions: 0 },       // 今までの合計（連続日数は数えない）
    money: {
      boxes: { tsukau:0, tameru:0, fuyasu:0, wakeru:0 },
      weekly: 1000,
      allowances: [],              // {id, date, by, amount, split:{}, splitAt, realAt, feel}（splitAt＝子どもが「これで きめる」、realAt＝本物の箱に入れた）
      interest: [],                // {id, due, kind, rate, base, amount, createdAt, paidAt, paidBy, shown}
      accruedUntil: null,          // ここまでの利息の日は計算済み
      bankStart: null,             // ふやす箱に初めて入れた日
      spends: [],                  // {id, date, by, box, amount, memo}
      gifts: [],                   // お年玉・お祝い {id, date, by, box, amount, memo}
      undone: [],                  // 取り消した記録 {date, by, kind, amount, what}
      goal: null,                  // {name, price, img}
      wakeruEver: 0,               // わけるに入れた合計（花の数）
      justSplit: false
    }
  };
}

/* 読み込んだ物を形にそろえる（壊れていても落ちない） */
const num = (v, d=0) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? n : d; };
const yenv = v => Math.min(MAX_YEN, Math.max(0, num(v)));
const str = (v, max=40) => (typeof v==='string' ? v : '').slice(0, max);
const isDate = s => typeof s==='string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const IMG_OK = s => typeof s==='string' && /^[a-z0-9_-]{1,40}\.png$/.test(s);
const ID_OK = s => typeof s==='string' && /^[a-z0-9]{1,30}$/.test(s);
const REC_OK = s => typeof s==='string' && /^[a-z0-9]{1,40}$/.test(s);
const id = v => ID_OK(v) ? v : uid();
const keyOk = k => !BAD_KEYS.includes(k);
const splitOf = (s, amount) => { if(!s || typeof s!=='object') return null; const o = Object.fromEntries(BOXES.map(b=>[b, Math.min(amount, Math.max(0, num(s[b])))])); return BOXES.reduce((a,b)=>a+o[b],0)===amount ? o : null; };

function sanitize(x){
  const d = defaults();
  if(!x || typeof x!=='object') return d;
  const o = d;
  const s = x.settings||{};
  o.settings.minutes = [5,10,15].includes(num(s.minutes)) ? num(s.minutes) : 10;
  o.settings.perDay = [1,2].includes(num(s.perDay)) ? num(s.perDay) : 2;
  o.settings.age = [3,5].includes(num(s.age)) ? num(s.age) : 5;
  o.settings.voice = s.voice!==false;
  o.settings.childName = str(s.childName, 12).replace(/[^ぁ-ゟ]/g,'');
  o.settings.yomiLevel = [1,2,3].includes(num(s.yomiLevel)) ? num(s.yomiLevel) : 1;
  if(Array.isArray(s.bigFor)) o.settings.bigFor = [...new Set(s.bigFor.filter(p=>PEOPLE.includes(p)))];
  if(Array.isArray(x.stars)) o.stars = x.stars.slice(-400).filter(t=>t&&isDate(t.date)).map(t=>({date:t.date, label:str(t.label,20), checked: ['yes','mada'].includes(t.checked)?t.checked:null}));
  if(Array.isArray(x.album)) o.album = x.album.slice(-200).filter(a=>a&&isDate(a.date)).map(a=>({id:id(a.id), date:a.date, kind:str(a.kind,60), title:str(a.title,40),
    emojis: Array.isArray(a.emojis)?a.emojis.slice(0,6).map(e=>str(e,40)):[], labels: Array.isArray(a.labels)?a.labels.slice(0,6).map(e=>str(e,30)):[], recs: Array.isArray(a.recs)?a.recs.slice(0,4).filter(REC_OK):[] }));
  { const mx = num(x.yomi && x.yomi.mix); o.yomi.mix = [-1,0,1].includes(mx) ? mx : 0; }
  o.adult = PEOPLE.includes(x.adult) ? x.adult : null;
  o.lastSeen = isDate(x.lastSeen) ? x.lastSeen : null;
  if(x.days && typeof x.days==='object') for(const k of Object.keys(x.days).slice(-400)){
    if(!isDate(k)) continue; const v = x.days[k]||{};
    o.days[k] = { started:Math.min(20,Math.max(0,num(v.started))), finished:Math.min(20,Math.max(0,num(v.finished))), extra:!!v.extra,
      log: Array.isArray(v.log) ? v.log.slice(0,200).filter(l=>l&&typeof l==='object').map(l=>({t:str(l.t,8), b:str(l.b,10), id:str(l.id,60), title:str(l.title,60), res:str(l.res,40)})) : [] };
  }
  if(x.session && typeof x.session==='object' && isDate(x.session.date)){
    const BLD = ['kangaeru','okane','kotoba','kazu'], KINDS = ['act','split','bank','reward'];
    const se = x.session, picks = Array.isArray(se.picks) ? se.picks.filter(b=>BLD.includes(b)).slice(0,3) : [];
    const queue = Array.isArray(se.queue) ? se.queue.slice(0,30).filter(q=>q&&BLD.includes(q.b)&&KINDS.includes(q.kind)).map(q=>({b:q.b, kind:q.kind, id:str(q.id,60)})) : [];
    if(picks.length && queue.length) o.session = { date:se.date, no:num(se.no,1), picks, queue, i:Math.min(Math.max(0,num(se.i)), queue.length), arrived:!!se.arrived, stage: ['play','walk','sleep'].includes(se.stage)?se.stage:'play' };
  }
  if(x.played && typeof x.played==='object') for(const k of Object.keys(x.played).slice(0,2000)){ if(!keyOk(k)) continue; const v=x.played[k]||{}; o.played[str(k,60)] = {n:Math.max(0,num(v.n)), last:isDate(v.last)?v.last:null}; }
  if(x.mada && typeof x.mada==='object') for(const k of Object.keys(x.mada).slice(0,500)){ if(!keyOk(k)) continue; const v=x.mada[k]||{}; o.mada[str(k,60)] = {title:str(v.title,60), emoji:str(v.emoji,40), since:isDate(v.since)?v.since:null, done:!!v.done, doneAt:isDate(v.doneAt)?v.doneAt:null}; }
  if(Array.isArray(x.likes)) o.likes = x.likes.slice(-50).filter(l=>l&&typeof l==='object').map(l=>({date:isDate(l.date)?l.date:null, name:str(l.name,20)}));
  o.residents = Math.min(10000, Math.max(0, num(x.residents)));
  o.totals.sessions = Math.min(100000, Math.max(0, num(x.totals && x.totals.sessions)));
  const m = x.money||{}, om = o.money;
  for(const b of BOXES) om.boxes[b] = yenv(m.boxes && m.boxes[b]);
  om.weekly = 1000;
  if(Array.isArray(m.allowances)) om.allowances = m.allowances.slice(-520).filter(a=>a&&isDate(a.date)).map(a=>{
    const amount = [500,1000].includes(num(a.amount)) ? num(a.amount) : 1000;
    const split = splitOf(a.split, amount);
    return { id:id(a.id), date:a.date, by:str(a.by,10), amount, feel:str(a.feel,10),
      split, splitAt: split && isDate(a.splitAt) ? a.splitAt : null,
      realAt: split && isDate(a.realAt) ? a.realAt : null };
  });
  if(Array.isArray(m.interest)) om.interest = m.interest.slice(-520).filter(i=>i&&isDate(i.due)).map(i=>{
    const kind = i.kind==='special' ? 'special' : 'normal';
    return { id:id(i.id), due:i.due, kind, rate: kind==='special' ? 0.05 : 0.01, base:yenv(i.base), amount:yenv(i.amount),
      createdAt: isDate(i.createdAt)?i.createdAt:i.due, paidAt:isDate(i.paidAt)?i.paidAt:null, paidBy:str(i.paidBy,10), shown:!!i.shown };
  });
  om.accruedUntil = isDate(m.accruedUntil) ? m.accruedUntil : null;
  om.bankStart = isDate(m.bankStart) ? m.bankStart : null;
  if(Array.isArray(m.spends)) om.spends = m.spends.slice(-520).filter(s=>s&&isDate(s.date)&&BOXES.includes(s.box)).map(s=>({id:id(s.id), date:s.date, by:str(s.by,10), box:s.box, amount:yenv(s.amount), memo:str(s.memo,30)}));
  if(Array.isArray(m.gifts)) om.gifts = m.gifts.slice(-520).filter(s=>s&&isDate(s.date)&&BOXES.includes(s.box)).map(s=>({id:id(s.id), date:s.date, by:str(s.by,10), box:s.box, amount:yenv(s.amount), memo:str(s.memo,30)}));
  if(Array.isArray(m.undone)) om.undone = m.undone.slice(-100).filter(u=>u&&isDate(u.date)).map(u=>({date:u.date, by:str(u.by,10), kind:str(u.kind,10), amount:yenv(u.amount), what:str(u.what,60)}));
  if(m.goal && typeof m.goal==='object' && str(m.goal.name)) om.goal = { name:str(m.goal.name,16), price:yenv(m.goal.price), img: IMG_OK(m.goal.img)?m.goal.img:'teddybear.png' };
  om.wakeruEver = Math.min(MAX_YEN*10, Math.max(0, num(m.wakeruEver)));
  om.justSplit = !!m.justSplit;
  return o;
}

/* 読み込みの前の検査：範囲の外が1つでもあれば断る（理由を返す） */
function check(x){
  const ng = [];
  const add = t => { if(!ng.includes(t) && ng.length < 4) ng.push(t); };
  // 名前の罠（__proto__ など）と、深すぎる・多すぎる中身
  let count = 0;
  (function walk(v, depth){
    if(ng.length >= 4) return;
    if(++count > 200000){ add('記録の数が多すぎます'); return; }
    if(depth > 8){ add('記録の形が深すぎます'); return; }
    if(v && typeof v==='object') for(const k of Object.keys(v)){
      if(BAD_KEYS.includes(k)){ add('使えない名前の項目があります'); return; }
      walk(v[k], depth+1);
    }
  })(x, 0);
  if(ng.length) return ng;
  const isNum = v => typeof v==='number' && Number.isFinite(v);
  const yenOk = (v, min=0) => v==null || (isNum(v) && Number.isInteger(v) && v>=min && v<=MAX_YEN);
  const arr = (v, max, label) => { if(v==null) return []; if(!Array.isArray(v)){ add(`${label}の形が違います`); return []; } if(v.length > max){ add(`${label}が多すぎます（${max}件まで）`); return []; } return v; };
  const m = x.money || {};
  if(m.boxes && typeof m.boxes==='object') for(const b of BOXES) if(!yenOk(m.boxes[b])) add(`箱の金額が範囲の外です（${(window.S && S.box && S.box[b]) || b}）`);
  for(const a of arr(m.allowances, 520, '渡した記録')){
    if(!a || typeof a!=='object'){ add('渡した記録の形が違います'); continue; }
    if(![500,1000].includes(a.amount)) add('渡した金額が500円・1000円ではない記録があります');
    if(a.realAt!=null && !isDate(a.realAt)) add('本物の箱の日付の形が違います');
    for(const k of ['split']) if(a[k]!=null){
      const s = a[k]; if(typeof s!=='object'){ add('分け方の形が違います'); continue; }
      let sum = 0; for(const b of BOXES){ const v = s[b]||0; if(!isNum(v) || v<0 || v%100) add('分け方の金額が範囲の外です'); sum += v; }
      if(sum !== a.amount) add('分け方の合計が、渡した金額と合いません');
    }
    if(a.id!=null && !ID_OK(a.id)) add('記録の番号の形が違います');
  }
  for(const e of arr(m.interest, 520, '利息の記録')){
    if(!e || typeof e!=='object'){ add('利息の記録の形が違います'); continue; }
    if(e.rate!=null && ![0.05, 0.01].includes(e.rate)) add('利息の率が決まりと違います');
    if(!yenOk(e.base) || !yenOk(e.amount)) add('利息の金額が範囲の外です');
    if(e.id!=null && !ID_OK(e.id)) add('記録の番号の形が違います');
  }
  for(const [list, label] of [[m.spends,'つかった記録'],[m.gifts,'お年玉の記録']]) for(const e of arr(list, 520, label)){
    if(!e || typeof e!=='object'){ add(`${label}の形が違います`); continue; }
    if(!yenOk(e.amount, 1)) add(`${label}の金額が範囲の外です`);
    if(e.id!=null && !ID_OK(e.id)) add('記録の番号の形が違います');
  }
  arr(m.undone, 100, '取り消しの記録');
  if(m.goal && typeof m.goal==='object' && !yenOk(m.goal.price)) add('ほしいものの値段が範囲の外です');
  if(m.wakeruEver!=null && !(isNum(m.wakeruEver) && m.wakeruEver>=0 && m.wakeruEver<=MAX_YEN*10)) add('わけるの合計が範囲の外です');
  if(x.days && typeof x.days==='object'){
    const ks = Object.keys(x.days);
    if(ks.length > 400) add('日ごとの記録が多すぎます');
    else for(const k of ks){ const v = x.days[k]; if(v && Array.isArray(v.log) && v.log.length > 200) { add('1日の記録が多すぎます'); break; } }
  }
  for(const a of arr(x.album, 400, 'アルバム')) if(a && Array.isArray(a.recs) && a.recs.some(r=>!REC_OK(r))) add('録音の番号の形が違います');
  arr(x.stars, 1000, 'はてなの星'); arr(x.likes, 200, 'すきなこと');
  if(x.played && typeof x.played==='object' && Object.keys(x.played).length > 2000) add('遊びの記録が多すぎます');
  if(x.mada && typeof x.mada==='object' && Object.keys(x.mada).length > 500) add('「まだ」の箱が多すぎます');
  if(x.residents!=null && !(isNum(x.residents) && x.residents>=0 && x.residents<=10000)) add('住人の数が範囲の外です');
  if(x.totals && x.totals.sessions!=null && !(isNum(x.totals.sessions) && x.totals.sessions>=0 && x.totals.sessions<=100000)) add('回数の合計が範囲の外です');
  return ng;
}

const Store = window.Store = {
  KEY, BOXES, PEOPLE, MAX_YEN, MAX_TEXT, ymd, parseYmd, uid, IMG_OK, ID_OK, REC_OK, num, str,
  ok: true,          // 保存できているか
  clockBack: null,   // 端末の日付が前回より前の時、前回の日
  state: defaults(),
  load(){
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch(e){ this.ok = false; }
    if(raw){ try { this.state = sanitize(JSON.parse(raw)); } catch(e){ this.state = defaults(); } }
    else this.state = defaults();
    this.prune();
    const t = ymd(), ls = this.state.lastSeen;
    this.clockBack = ls && t < ls ? ls : null;
    if(!ls || t > ls){ this.state.lastSeen = t; this.save(); }
    return this.state;
  },
  save(){
    try { localStorage.setItem(KEY, JSON.stringify(this.state)); this.ok = true; }
    catch(e){ this.ok = false; }
  },
  /* 古い日の記録は60日分だけ残す（容量を小さく） */
  prune(){
    const keys = Object.keys(this.state.days).sort();
    while(keys.length > 60){ delete this.state.days[keys.shift()]; }
  },
  day(d=ymd()){
    return this.state.days[d] || (this.state.days[d] = {started:0, finished:0, extra:false, log:[]});
  },
  export(o={}){
    const x = JSON.parse(JSON.stringify(this.state));
    if(o.noName) x.settings.childName = '';
    x.exportedAt = new Date().toISOString();
    return JSON.stringify(x, null, 2);
  },
  /* 読み込み：大きさ・形・範囲を確かめてから置き換える。失敗したら理由を返す */
  import(text){
    if(typeof text!=='string' || !text.trim()) return '控えの中身が空です';
    if(text.length > MAX_TEXT) return 'ファイルが大きすぎます（1MBまで）';
    let x;
    try { x = JSON.parse(text); } catch(e){ return 'JSONとして読めませんでした'; }
    if(!x || typeof x!=='object' || x.app!=='tanepiyo') return 'このアプリの書き出しファイルではないようです';
    const ng = check(x);
    if(ng.length) return 'この控えは読みこめませんでした：' + ng.join('／');
    this.state = sanitize(x); this.state.lastSeen = ymd(); this.save();
    return null;
  },
  reset(){ this.state = defaults(); this.state.lastSeen = ymd(); this.save(); },
  /* 録音の番号（アルバムに残っている物） */
  recIds(){ return new Set(this.state.album.flatMap(a=>a.recs)); },
  _sanitize: sanitize, _check: check
};

/* ============================================================
   おこづかい帳の記録の出し入れ（親の画面から）：お年玉・取り消し・本物の箱がまだの1000円
   計算そのもの（利息・分ける）は money.js。ここは記録の足し引きだけ
   ============================================================ */
const mm = () => Store.state.money;
const today = () => ymd();
function startBankIfNeeded(m){ if(m.boxes.fuyasu > 0 && !m.bankStart){ m.bankStart = today(); m.accruedUntil = today(); } }
function stopBankIfEmpty(m){ if(m.boxes.fuyasu===0 && !m.interest.length){ m.bankStart = null; m.accruedUntil = null; } }
function noteUndo(m, by, kind, amount, what){ m.undone.push({date:today(), by:by||'', kind, amount, what:String(what||'').slice(0,60)}); if(m.undone.length > 100) m.undone.shift(); }

const Ledger = window.Ledger = {
  /* お年玉・お祝い：金額とどの箱かを選んで入れる */
  gift(by, amount, box, memo){
    const m = mm(); amount = Math.floor(Number(amount));
    if(!BOXES.includes(box)) return '入れる箱が選ばれていません';
    if(!(amount >= 1)) return '金額が入っていません';
    if(amount > MAX_YEN) return '1回に記録できるのは100万円までです';
    if(m.boxes[box] + amount > MAX_YEN) return '箱の中が100万円をこえるため、記録できません';
    m.boxes[box] += amount;
    if(box==='wakeru') m.wakeruEver += amount;
    startBankIfNeeded(m);
    const g = {id:uid(), date:today(), by:by||'', box, amount, memo:String(memo||'').slice(0,30)};
    m.gifts.push(g); if(m.gifts.length > 520) m.gifts.shift();
    Store.save(); return null;
  },
  /* 本物の箱にまだ入れていない1000円（分け方は記録済み） */
  notReal(){ return mm().allowances.filter(a=>a.splitAt && !a.realAt); },

  /* 記録の一覧（新しい順）。kind: give / gift / interest / spend */
  list(){
    const m = mm(), out = [];
    for(const a of m.allowances) out.push({kind:'give', id:a.id, date:a.date, by:a.by, amount:a.amount, split:a.split, realAt:a.realAt, feel:a.feel});
    for(const g of m.gifts) out.push({kind:'gift', id:g.id, date:g.date, by:g.by, amount:g.amount, box:g.box, memo:g.memo});
    for(const e of m.interest) out.push({kind:'interest', id:e.id, date:e.paidAt||e.due, due:e.due, by:e.paidBy, amount:e.amount, base:e.base, special:e.kind==='special', paid:!!e.paidAt});
    for(const s of m.spends) out.push({kind:'spend', id:s.id, date:s.date, by:s.by, amount:s.amount, box:s.box, memo:s.memo});
    return out.sort((x,y)=> y.date.localeCompare(x.date));
  },
  /* 取り消し：押し間違えた記録を元に戻す。箱の残高が足りない時は断る */
  undo(kind, rid, by){
    const m = mm(), B = m.boxes;
    if(kind==='give'){
      const i = m.allowances.findIndex(a=>a.id===rid); if(i<0) return '記録が見つかりません';
      const a = m.allowances[i];
      if(a.split){
        if(BOXES.some(b=>B[b] < a.split[b])) return 'short';
        for(const b of BOXES) B[b] -= a.split[b];
        m.wakeruEver = Math.max(0, m.wakeruEver - a.split.wakeru);
        stopBankIfEmpty(m);
      }
      m.allowances.splice(i, 1);
      noteUndo(m, by, 'give', a.amount, a.date);
    } else if(kind==='gift'){
      const i = m.gifts.findIndex(g=>g.id===rid); if(i<0) return '記録が見つかりません';
      const g = m.gifts[i];
      if(B[g.box] < g.amount) return 'short';
      B[g.box] -= g.amount;
      if(g.box==='wakeru') m.wakeruEver = Math.max(0, m.wakeruEver - g.amount);
      stopBankIfEmpty(m);
      m.gifts.splice(i, 1);
      noteUndo(m, by, 'gift', g.amount, g.date);
    } else if(kind==='spend'){
      const i = m.spends.findIndex(s=>s.id===rid); if(i<0) return '記録が見つかりません';
      const s = m.spends[i];
      if(B[s.box] + s.amount > MAX_YEN) return '箱の中が100万円をこえるため、取り消せません';
      B[s.box] += s.amount;
      m.spends.splice(i, 1);
      noteUndo(m, by, 'spend', s.amount, s.date);
    } else if(kind==='interest'){
      const e = m.interest.find(x=>x.id===rid); if(!e || !e.paidAt) return '払った記録が見つかりません';
      if(B.fuyasu < e.amount) return 'short';
      B.fuyasu -= e.amount;
      e.paidAt = null; e.paidBy = ''; e.shown = false;
      noteUndo(m, by, 'interest', e.amount, e.due);
    } else return '記録が見つかりません';
    m.justSplit = false;
    Store.save(); return null;
  }
};
})();
