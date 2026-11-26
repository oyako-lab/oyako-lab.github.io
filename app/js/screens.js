/* 画面：はじめ・ホーム・あそびの枠・1000円・おかねの はこ・りそく・見回る・ねる */
(function(){
const {el, esc, wait, rnd, shuffle} = Play;
const SCR = () => document.getElementById('scr');
const LAYER = () => document.getElementById('layer');
const BLD = ['kangaeru','okane','kotoba','kazu'];
const BINFO = {
  kangaeru:{c:'#E05BD8', l:'#FF9CF5', d:'#9A2E94', o:'#5B1257', icon:'lightbulb.png', house:'castle.png'},
  okane:{c:'#FF6FA5', l:'#FFA8C9', d:'#C23A72', o:'#6B1238', icon:'coin.png'},
  kotoba:{c:'#1E9BF0', l:'#5CC8FF', d:'#0B6CB8', o:'#0A3D6B', icon:'openbook.png', house:'housewithgarden.png'},
  kazu:{c:'#4CBF1A', l:'#8EE03A', d:'#2E8A0E', o:'#1F4D0A', icon:'abacus.png', house:'school.png'}
};
/* 建物の印（おかね は ホームと同じ 100円玉） */
const bicon = k => k==='okane' ? '<div class="c100 mini bic"></div>' : `<img src="img/${BINFO[k].icon}" alt="">`;
const RESIDENTS = ['rabbitface','penguin','fox','panda','koala','catface','dogface','hamster','turtle','bird','frog','elephant','giraffe','lion','mouseface','pigface'];
const RES_SPOT = [[300,250],[690,262],[402,382],[598,382],[262,520],[740,520],[455,600],[560,600],[160,350],[840,360],[360,640],[650,640],[200,430],[800,440],[480,230],[540,232]];
const FLOWER_SPOT = [[372,300,'tulip'],[316,566,'hibiscus'],[668,566,'sunflower'],[650,300,'blossom'],[250,470,'tulip'],[760,470,'hibiscus'],[430,470,'sunflower'],[590,470,'blossom'],[180,560,'tulip'],[840,560,'hibiscus'],[470,650,'sunflower'],[560,650,'blossom'],[140,300,'tulip'],[880,280,'hibiscus']];

/* 島の背景（ホーム・見回る・ねる で共通） */
function islandHTML(o={}){
  return `<div class="rays"></div>
  <img class="cloud" src="img/cloud.png" style="left:640px;top:96px;width:120px" alt="">
  <img class="cloud" src="img/cloud.png" style="left:230px;top:104px;width:92px;opacity:.85;animation-delay:-6s" alt="">
  <div class="sea"></div><div class="ov foam"></div><div class="ov sand"></div><div class="ov cliff"></div><div class="ov grass"></div>
  <svg class="path" width="1024" height="768"><g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="M250 330 C 330 360, 400 360, 512 330 M790 330 C 700 360, 620 360, 512 330 M215 560 C 300 520, 380 500, 512 470 M809 560 C 720 520, 640 500, 512 470 M512 360 L512 440" stroke="#E3B86A" stroke-width="40"/>
    <path d="M250 330 C 330 360, 400 360, 512 330 M790 330 C 700 360, 620 360, 512 330 M215 560 C 300 520, 380 500, 512 470 M809 560 C 720 520, 640 500, 512 470 M512 360 L512 440" stroke="#FFEDB8" stroke-width="30"/></g></svg>
  <img class="deco sway ${o.tap?'tapme':''}" data-say="palm" src="img/palmtree.png" style="left:40px;top:250px;width:116px" alt="">
  <img class="deco sway ${o.tap?'tapme':''}" data-say="palm" src="img/palmtree.png" style="left:884px;top:300px;width:104px;animation-delay:-1.2s" alt="">
  <img class="deco ${o.tap?'tapme':''}" data-say="crab" src="img/crab.png" style="left:96px;top:604px;width:52px" alt="">
  <img class="deco bob ${o.tap?'tapme':''}" data-say="boat" src="img/sailboat.png" style="left:930px;top:668px;width:80px;animation-duration:3.4s" alt="">
  ${flowersHTML(o.tap)}${boughtHTML(o.tap)}`;
}
function flowersHTML(tap){
  const n = Money.flowers();
  return FLOWER_SPOT.slice(0, Math.max(3, n)).map(([x,y,f],i)=>`<img class="deco flower ${i>=3?'given':''} ${tap?'tapme':''}" data-say="flower" src="img/${f}.png" style="left:${x}px;top:${y}px;width:${i>=3?36:40}px" alt="">`).join('');
}
/* おみせやさんで買った物は島に置かれる（fix_list A4）。記録はアルバム（kind: okane.omise）の絵 */
const ITEM_SPOT = [[366,196],[600,196],[352,392],[618,392]];
function boughtHTML(tap){
  const items = Store.state.album.filter(a=>a.kind==='okane.omise' && a.emojis.length).slice(-ITEM_SPOT.length);
  return items.map((a,i)=>`<img class="deco bought ${tap?'tapme':''}" data-say="item" data-name="${esc(a.labels[0]||'')}" src="img/${Play.efile(a.emojis[0])}" style="left:${ITEM_SPOT[i][0]}px;top:${ITEM_SPOT[i][1]}px" alt="">`).join('');
}
function residentsHTML(cls='', extra=0){
  const n = Math.min(RESIDENTS.length, Store.state.residents + extra);
  return RESIDENTS.slice(0, n).map((r,i)=>`<img class="resident ${cls} ${i===n-1&&extra?'newcomer':''}" data-i="${i}" src="img/${r}.png" style="left:${RES_SPOT[i][0]}px;top:${RES_SPOT[i][1]}px" alt="">`).join('');
}
/* おかねの建物の木：お金を入れた時だけ育つ（学習では変わらない） */
function moneyTreeHTML(){
  const stg = Money.treeStage(), ap = Money.apples();
  if(stg===0) return `<img class="seedtree" src="img/seedling.png" alt="">`;
  const sc = [0, .62, .82, 1][stg];
  const spots = [[150,30],[196,56],[160,76],[128,48],[184,22],[206,86]];
  return `<div class="otree" data-tree style="transform:scale(${sc});transform-origin:50% 100%"></div>` + spots.slice(0, ap).map(([x,y])=>`<img class="deco" src="img/redapple.png" style="left:${x}px;top:${y}px;width:28px" alt="">`).join('');
}

/* 遊びの部屋（建物ごとの背景）。かんがえる＝お城の中・ことば＝家の中・かず＝教室・おかね＝お店の前 */
function roomHTML(b){
  if(b==='kangaeru') return `<div class="room r-kangaeru"><div class="wall"></div>
    <div class="arch a1"><i></i></div><div class="arch a2"><i></i></div>
    <div class="banner b1"><img src="img/crown.png" alt=""></div><div class="banner b2"><img src="img/crown.png" alt=""></div>
    <div class="pillar p1"></div><div class="pillar p2"></div>
    <img class="cdl c1 tapdeco" src="img/candle.png" alt=""><img class="cdl c2 tapdeco" src="img/candle.png" alt="">
    <div class="floor"></div><div class="carpet"></div><div class="spot"></div></div>`;
  if(b==='kotoba') return `<div class="room r-kotoba"><div class="wall"></div><div class="wains"></div>
    <div class="win"><i class="sky"></i><img src="img/cloud.png" alt=""><i class="cur l"></i><i class="cur r"></i></div>
    <div class="shelf2">${[0,1,2].map(r=>`<div class="sh-row">${Array.from({length:7},(_,i)=>`<i style="--h:${60+((i*37+r*11)%30)}px;--b:${['#FF6FA5','#1E9BF0','#FFC800','#4CBF1A','#B65CF0','#FF9600','#5CC8FF'][(i+r*3)%7]}"></i>`).join('')}</div>`).join('')}</div>
    <img class="frame tapdeco" src="img/framedpicture.png" alt="">
    <div class="floor"></div><div class="rug"></div><img class="plant tapdeco" src="img/pottedplant.png" alt=""><div class="spot"></div></div>`;
  if(b==='kazu') return `<div class="room r-kazu"><div class="wall"></div>
    <div class="board"><div class="chalk c1">1 2 3</div><div class="chalk c2">4 5 6</div><div class="chalk c3">+ =</div><div class="ledge"></div></div>
    <img class="clock tapdeco" src="img/mantelpiececlock.png" alt=""><img class="rul tapdeco" src="img/triangularruler.png" alt=""><img class="abc tapdeco" src="img/abacus.png" alt="">
    <div class="floor"></div><div class="spot"></div></div>`;
  return `<div class="room r-okane"><div class="sky"></div><div class="wall"></div>
    <div class="awn"></div><div class="sw s1"><img src="img/teddybear.png" alt=""><img src="img/balloon.png" alt=""></div><div class="sw s2"><img src="img/redapple.png" alt=""><img src="img/doughnut.png" alt=""></div>
    <img class="lan l1 tapdeco" src="img/redpaperlantern.png" alt=""><img class="lan l2 tapdeco" src="img/redpaperlantern.png" alt="">
    <div class="floor"></div><div class="spot"></div></div>`;
}

/* 目標の見せ方（fix_list A1）：分け終えた後・おかねの はこ・あと なんかい で共通。{node, voice} */
function goalView(goal, saved, perYen, o={}){
  const v = Money.goalView(saved, perYen, goal);
  if(v.kind==='none') return null;
  const toy = `img/${goal.img || 'teddybear.png'}`;
  let mid = '', voice = '';
  if(v.kind==='reach'){ mid = `<div class="gv-t">${S.goal_reach.replace(/<br>/g,' ')}</div>`; voice = S.goal_reach_v; }
  else if(v.kind==='nights'){ mid = `<div class="gv-t">${S.goal_nights.replace('%n', v.n).replace(/<br>/g,' ')}</div><div class="moonrow">${'<img src="img/crescentmoon.png" alt="">'.repeat(v.n)}<img class="gv-end" src="${toy}" alt=""></div>`; voice = S.goal_nights_v(v.n); }
  else if(v.kind==='paydays'){ mid = `<div class="gv-t">${S.goal_paydays(v.n).replace(/<br>/g,' ')}</div><div class="stamps">${Array.from({length:v.n},(_,i)=>`<i class="stamp" style="animation-delay:${(i*.12).toFixed(2)}s"><b>1000</b></i>`).join('')}<img class="gv-end" src="${toy}" alt=""></div>`; voice = S.goal_paydays_v(v.n); }
  else { const t = (v.kind==='dream' ? S.goal_dream : S.goal_zero).replace(/<br>/g,' '); mid = `<div class="gv-t ${v.kind}">${t}</div><div class="bar gv-bar"><i style="width:${Math.max(4, v.pct)}%"></i></div>`; voice = v.kind==='dream' ? S.goal_dream_v : S.goal_zero_v; }
  const node = el(`<div class="gview k-${v.kind} ${o.cls||''}"><div class="gv-toy" data-name="${esc(goal.name)}"><img src="${toy}" alt=""></div><div class="gv-main"><div class="gv-name">${esc(S.goal_want(goal.name))}</div>${mid}</div></div>`);
  return {node, voice, kind:v.kind};
}

const Screens = window.Screens = {
  BINFO, goalView,

  /* ---------- はじめ（最初のタップで音が出せるようにする） ---------- */
  start(){
    const can = Flow.canStart(), s = Store.state.session, today = Store.ymd();
    const resume = s && s.date===today;
    const night = !can && !resume;
    SCR().innerHTML = `<div class="screen start ${night?'night':''}">${islandHTML()}${residentsHTML()}
      ${night?'<div class="nightsky full"></div><img class="moon" src="img/crescentmoon.png" alt="">':''}
      <div class="piyo ${night?'sleep':'idle'} startpiyo" data-piyo></div>
      ${night?'<img class="zzz" src="img/zzz.png" alt="">':''}
      <div class="say-top"><div class="bubble" id="say">${esc(night ? S.start_rest : resume ? S.start_hello : Store.day().started ? S.start_again : S.start_hello)}</div></div>
      ${night ? '' : `<button class="btn-c go sweep ready" id="startbtn" style="top:470px"><span class="tt y" style="color:#fff">${esc(resume?S.resume:S.start_btn)}</span></button>`}
      <button class="btn-c blue listen" id="listen" style="border-radius:50%"><span class="sp"><img src="img/speaker.png" alt=""></span></button>
      ${parentBtnHTML()}</div>`;
    K.hydrate(SCR());
    bindParent();
    { const say = document.getElementById('say'); V.last = V.clean(say.textContent); K.listen(document.getElementById('listen'), say, SCR().querySelector('.startpiyo')); }
    // はじめの画面の たねぴよ も、押すと話す
    K.tap(SCR().querySelector('.startpiyo'), ()=>{ const p = SCR().querySelector('.startpiyo'); K.purun(p); V.say(document.getElementById('say').textContent); });
    const b = document.getElementById('startbtn');
    if(b) K.tap(b, ()=>{ V.say(document.getElementById('say').textContent); if(resume) Flow.resume(); else App.go('home'); });
  },

  /* ---------- ホーム（a_home） ---------- */
  home(){
    if(!Flow.canStart()){ App.go('start'); return; }
    const need = Flow.picksNeeded();
    const bld = (k, x, y, extra='') => { const b = BINFO[k];
      return `<button class="bld ${k==='okane'?'money':''}" data-k="${k}" style="left:${x}px;top:${y}px;--c:${b.c};--l:${b.l};--d:${b.d};--o:${b.o}">
      <div class="inner"><i class="ped"></i>${k==='okane' ? `${moneyTreeHTML()}<div class="pig" data-pig></div><i class="pigcoin c100 mini" id="pigcoin"></i><div class="mark"><div class="c100 mini"></div></div>`
        : `<img class="house" src="img/${b.house}" alt=""><div class="mark"><img src="img/${b.icon}" alt=""></div>`}
      <div class="plate">${S.bld[k]}</div><div class="num"></div></div></button>`; };
    SCR().innerHTML = `<div class="screen home">${islandHTML()}
      <div class="plaza"></div>${residentsHTML('home')}
      <button class="piyo idle center-me" data-piyo id="me"></button>
      ${bld('kangaeru',150,150)}${bld('okane',646,146)}${bld('kotoba',115,402)}${bld('kazu',709,402)}
      <div class="plank" style="${need===2?'width:250px;left:387px':''}"><div class="cap">${esc(S.home_today(need))}</div>${'<div class="slot">?</div>'.repeat(need)}</div>
      <button class="btn-c go sweep wait" id="go"><span class="tt y" style="color:#fff">${S.home_omakase}</span></button>
      <button class="btn-c blue listen" id="listen" style="border-radius:50%"><span class="sp"><img src="img/speaker.png" alt=""></span></button>
      <div class="say-top"><div class="bubble" id="say">${S.home_ask}</div></div>
      ${parentBtnHTML()}</div>`;
    K.hydrate(SCR());
    bindParent();
    const slots = [...SCR().querySelectorAll('.slot')], picks = [];
    const go = document.getElementById('go'), say = document.getElementById('say'), me = document.getElementById('me');
    const speak = t => { say.textContent = t; K.restart(say,'pop'); V.say(t); };
    function render(){
      slots.forEach((s,i)=>{ const p=picks[i]; s.className='slot'+(p?' on':''); s.innerHTML=p?bicon(p.k):'?'; if(p){ s.style.setProperty('--c',p.c); s.style.setProperty('--d',p.d); } });
      SCR().querySelectorAll('.bld').forEach(b=>{ const i=picks.findIndex(p=>p.b===b); b.classList.toggle('on',i>=0); b.querySelector('.num').textContent=i+1; });
      go.classList.toggle('wait',picks.length<need); go.classList.toggle('ready',picks.length===need);
      go.querySelector('.tt').textContent = picks.length===need ? S.home_go : S.home_omakase;
    }
    SCR().querySelectorAll('.bld').forEach(b=>K.tap(b, async()=>{
      K.purun(b.querySelector('.inner'));
      const i = picks.findIndex(p=>p.b===b);
      if(i>=0){ picks.splice(i,1); render(); speak(S.home_more(need-picks.length)); return; }
      if(picks.length>=need){ K.restart(SCR().querySelector('.plank'),'wig'); speak(S.home_full); return; }
      const k = b.dataset.k, info = BINFO[k];
      const p = {b, k, icon:`img/${info.icon}`, c:info.c, d:info.d}; picks.push(p);
      const slot = slots[picks.length-1], from = K.center(b.querySelector('.mark')), to = K.center(slot);
      const f = k==='okane' ? el('<div class="c100 mini"></div>') : document.createElement('img'); if(k!=='okane'){ f.src = p.icon; f.style.width = '58px'; }
      b.classList.add('on'); b.querySelector('.num').textContent = picks.length;
      V.say(S.bld_v[k], {noRepeat:true});
      await K.fly(f, from, to, {dur:560, lift:120, s1:.9});
      render(); K.purun(slot); K.sparkle(to.x, to.y, {n:9, dist:60});
      me.classList.add('happy'); setTimeout(()=>me.classList.remove('happy'), 600);
      if(picks.length===need){ K.purun(go); K.sparkle(512,598,{n:14,dist:150}); speak(S.home_ready); }
      else say.textContent = S.home_more(need-picks.length);
    }));
    K.tap(me, ()=>{ K.purun(me); K.restart(say,'pop'); V.again(); });
    K.listen(document.getElementById('listen'), say, me);
    K.tap(go, async()=>{
      if(picks.length<need){
        // おまかせ：分ける本番・りそくがあれば おかね から。あとは しばらく行っていない所
        for(const k of Flow.omakase()){ if(picks.length>=need) break; const b = SCR().querySelector(`.bld[data-k="${k}"]`); if(!picks.some(p=>p.b===b)){ b.click(); await K.wait(640); } }
        return;
      }
      K.confetti({x:512, y:560});
      go.style.pointerEvents = 'none';
      await K.wait(700);
      Flow.start(picks.map(p=>p.k));
    });
    render();
    setTimeout(()=>V.say(S.home_ask), 300);
    // 1000円の画面から戻った時だけ、硬貨が1回「ちゃりん」と入る
    if(Money.m.justSplit){ Money.m.justSplit = false; Store.save(); setTimeout(()=>{ const c=document.getElementById('pigcoin'); if(!c) return; c.classList.add('once'); setTimeout(()=>{ const b=SCR().querySelector('.bld.money .pig'); if(!b) return; K.purun(b); const p=K.center(b,.45,.2); K.sparkle(p.x,p.y,{n:7,dist:40}); },820); }, 1200); }
  },

  /* ---------- あそびの枠（どの遊びも同じ位置：左上＝もう一回きく）。建物ごとに部屋の背景 ---------- */
  playFrame(picks, cur){
    const bk = (picks||[])[cur] || 'okane', info = BINFO[bk];
    SCR().innerHTML = `<div class="screen play" data-b="${bk}" style="--c:${info.c};--l:${info.l};--d:${info.d};--o:${info.o}">
      ${roomHTML(bk)}
      <div id="area"></div>
      <button class="btn-c blue listen" id="listen" style="border-radius:50%"><span class="sp"><img src="img/speaker.png" alt=""></span></button>
      <div class="say-top play"><div class="bubble" id="say"></div></div>
      <button class="piyo idle helper2" data-piyo id="helper"></button>
      <button class="btn-c green nextbtn k-hide" id="pnext"><span class="tt g">${S.next}</span></button>
      <div class="trail">${(picks||[]).map((k,i)=>`<div class="tr ${i<cur?'done':''} ${i===cur?'now':''}" style="--c:${BINFO[k].c}">${bicon(k)}</div>`).join('<i class="tr-d"></i>')}</div>
      ${parentBtnHTML()}</div>`;
    K.hydrate(SCR()); bindParent();
    const area = document.getElementById('area'), say = document.getElementById('say'), helper = document.getElementById('helper'), next = document.getElementById('pnext');
    let nextRes = null;
    K.tap(next, ()=>{ if(next.classList.contains('k-hide')) return; K.purun(next); const r = nextRes; nextRes = null; next.classList.add('k-hide'); r && r(); });
    K.tap(helper, ()=>{ K.purun(helper); helper.classList.add('happy'); setTimeout(()=>helper.classList.remove('happy'), 600); V.again(); });
    // 大きく出た絵を押すと、名前を言う（答えのボタンは別。fix_list A5）
    area.addEventListener('click', e=>{
      const t = e.target.closest('.qshow, .goalhead, .r3item, .albumcard, .stc, .door .behind, .keeper, .openshelf .pic, .rb');
      if(!t || e.target.closest('button.opt')) return;
      const n = t.querySelector('[data-name]') || (t.dataset.name ? t : null);
      K.purun(t);
      if(n && n.dataset.name) V.say(n.dataset.name, {noRepeat:true});
      const c = K.center(t); K.sparkle(c.x, c.y, {n:6, dist:50});
    });
    // 部屋の飾りも押すと動く
    SCR().querySelectorAll('.room .tapdeco').forEach(d=>d.addEventListener('click', ()=>{ K.purun(d); const c = K.center(d); K.sparkle(c.x, c.y, {n:6, dist:40}); }));
    const ui = {
      area,
      bubble(t){ say.innerHTML = esc(V.clean(t)); say.classList.toggle('long', V.clean(t).length > 22); K.restart(say,'pop'); },
      say(t, voice){ if(!t || !say.isConnected) return; ui.bubble(t); V.say(voice ?? t); },
      hint(t){ ui.say(t); K.restart(helper,'wig'); },
      happy(){ helper.classList.add('happy'); K.purun(helper); setTimeout(()=>helper.classList.remove('happy'), 900); },
      think(on){ helper.classList.toggle('think', !!on); },
      waitNext(label, o={}){ next.querySelector('.tt').textContent = label || S.next; if(!o.hidden){ next.classList.remove('k-hide'); K.restart(next,'k-pop'); } return new Promise(r=>{ nextRes = r; }); },
      showNext(){ if(nextRes){ next.classList.remove('k-hide'); K.restart(next,'k-pop'); } },
      hideNext(){ next.classList.add('k-hide'); },
      clear(){ area.innerHTML = ''; next.classList.add('k-hide'); nextRes = null; helper.classList.remove('think','listen'); },
      get nextShown(){ return !next.classList.contains('k-hide'); },
      helper
    };
    K.listen(document.getElementById('listen'), say, helper);
    return ui;
  },
  /* 建物が変わる時：建物の扉が開いて、中に入る */
  async interstitial(k){
    const info = BINFO[k];
    const sign = k==='okane' ? '<div class="c100 mini"></div>' : `<img src="img/${info.icon}" alt="">`;
    const n = el(`<div class="inter door-${k}" style="--c:${info.c};--l:${info.l};--d:${info.d};--o:${info.o}">
      <div class="i-sky"></div><div class="i-ground"></div>
      <div class="i-wall"><div class="i-roof"></div>
        <div class="i-sign"><span class="i-ic">${sign}</span><span class="i-t">${esc(S.bld[k])}</span></div>
        <div class="i-frame"><div class="i-inside"></div><div class="i-leaf l"><i></i></div><div class="i-leaf r"><i></i></div></div>
      </div>
      <div class="piyo idle i-piyo" data-piyo></div></div>`);
    LAYER().appendChild(n); K.hydrate(n); V.say(S.next_bld(k));
    await wait(700);
    n.classList.add('open'); const c = K.center(n.querySelector('.i-frame')); K.sparkle(c.x, c.y, {n:14, dist:140});
    await wait(900); n.classList.add('enter');
    await wait(650); n.classList.add('out'); await wait(300); n.remove();
  },

  /* ---------- 1000円を分ける（a_split）。100円玉の枚数を返す ---------- */
  split(o={}){
    return new Promise(resolve=>{
      const coins = o.coins || 10, boxes = o.boxes || Store.BOXES;
      const goal = Money.m.goal, saved = Money.m.boxes.tameru;
      const BOXC = {tsukau:'--c:#FF9600;--l:#FFC15C;--o:#7A3B00', tameru:'--c:#1E9BF0;--l:#5CC8FF;--o:#0A3D6B', fuyasu:'--c:#4CBF1A;--l:#8EE03A;--o:#1F4D0A', wakeru:'--c:#B65CF0;--l:#DDA2FF;--o:#4A1670'};
      const CONT = {tsukau:'<img class="grow" src="img/shoppingbags.png" alt=""><div class="bagcoins"></div>', tameru:'<div class="jar"><i class="lid"></i><div class="glass"><div class="stack"></div></div></div>', fuyasu:'<img class="seed" src="img/seedling.png" alt=""><div class="sapl" data-tree></div>', wakeru:'<img class="grow" src="img/wrappedgift.png" alt=""><img class="gheart" src="img/sparklingheart.png" alt="">'};
      const L = el(`<div class="screen splitscr">
        <div class="rays" style="top:330px;opacity:.8"></div>
        <img class="cloud" src="img/cloud.png" style="left:420px;top:96px;width:110px;opacity:.7" alt="">
        <div class="sea" style="top:560px"></div>
        <div class="ov sand" style="left:-80px;top:470px;width:1184px;height:420px"></div>
        <div class="ov grass" style="left:-40px;top:480px;width:1104px;height:400px"></div>
        <button class="btn-c blue listen" id="slisten" style="border-radius:50%"><span class="sp"><img src="img/speaker.png" alt=""></span></button>
        <div class="ribbon" style="top:20px">${S.split_title}${o.practice?`<span class="ptag">${S.split_practice}</span>`:''}</div>
        <div class="tray ${coins<=5?'one':''}">${Array.from({length:coins},(_,i)=>`<div class="cell"><div class="coin"><div class="c100" style="--d:${(i*0.25).toFixed(2)}s"></div></div></div>`).join('')}</div>
        <div class="hint" id="shint">${o.hintHTML || S.split_hint}</div>
        <div class="helper piyo idle" data-piyo id="shelper" style="left:36px;top:262px;width:124px;height:124px"></div>
        <div class="goal sgoal" style="left:850px;right:auto;top:150px;width:160px;height:272px">
          ${goal ? `<img class="toy" src="img/${goal.img}" style="left:28px;top:-28px;width:104px" alt=""><div class="t1 gname">${esc(S.goal_want(goal.name))}</div>
          <div class="bar" style="left:14px;right:14px;bottom:18px"><i id="gbar"></i></div>`
          : `<img class="toy" src="img/wrappedgift.png" style="left:38px;top:-20px;width:84px" alt=""><div class="t2" style="left:0;right:0;top:90px;text-align:center;font-size:20px;line-height:1.35">${S.goal_none}</div>`}
        </div>
        <div class="boxes ${boxes.length<4?'few':''}">${boxes.map(k=>`<button class="box" data-k="${k}" style="${BOXC[k]}"><div class="body"><div class="head">${S.box[k]}</div><div class="cont">${CONT[k]}</div><div class="mouth"></div><div class="n">0えん</div>${k==='fuyasu'&&Money.isSpecial()?`<div class="spbadge">${S.bank_special}</div>`:''}</div></button>`).join('')}</div>
        <div class="done" id="sdone"><div class="ribbon green">${S.split_done}</div>
          <div class="donebtns"><button class="btn-c ibtn" id="sredo" style="width:250px;height:116px"><img src="img/counterclockwisearrowsbutton.png" alt=""><span class="tt y" style="color:#fff">${S.split_again}</span></button>
          <button class="btn-c green ibtn" id="sok" style="width:290px;height:116px"><img src="img/checkmarkbutton.png" alt=""><span class="tt g">${o.practice?S.next:S.split_decide}</span></button></div></div>
      </div>`);
      LAYER().appendChild(L); K.hydrate(L);
      const hint = L.querySelector('#shint'), helper = L.querySelector('#shelper');
      const gbar = L.querySelector('#gbar');
      // 分けている途中は数を出さない（棒だけ）。「あと◯かい」は「これで きめる」の後に出す（fix_list A1）
      const goalUpd = n => {
        if(!goal || !gbar) return;
        const now = saved + 100*n, pct = Math.min(100, now/goal.price*100);
        gbar.style.width = pct+'%'; gbar.parentElement.classList.toggle('full', now>=goal.price);
      };
      goalUpd(0);
      const intro = o.intro || S.split_say;
      V.say(intro);
      K.tap(L.querySelector('#slisten'), ()=>{ K.restart(L.querySelector('#slisten'),'talking'); K.restart(hint,'pop'); V.again(); });
      let st = null;
      st = K.split({
        onLand(k, n){
          if(k==='tameru'){ goalUpd(n); const g = L.querySelector('.goal'); const c = K.center(g); K.sparkle(c.x, c.y, {n:8, dist:60}); }
          hint.innerHTML = S.split_more; helper.classList.add('happy'); setTimeout(()=>helper.classList.remove('happy'), 600);
        },
        onDone(){
          L.querySelector('#sdone').classList.add('on'); K.confetti({x:512, y:300}); helper.classList.add('happy'); hint.innerHTML = S.split_done;
          // 黄と緑のボタンを、声と光で1つずつ見せる（字が読めなくても分かる）
          const rb = L.querySelector('#sredo'), ob = L.querySelector('#sok');
          V.say((o.doneSay || S.split_done) + '。 ' + S.split_ask_v);
          setTimeout(()=>{ if(rb.isConnected) K.restart(rb,'callout'); }, 1700);
          setTimeout(()=>{ if(ob.isConnected) K.restart(ob,'callout'); }, 2900);
        }
      }, L);
      // 3歳は、押すと まず名前を言って光る → もう一度押すと決まる（押し間違えの防止）
      const a3 = Store.state.settings.age<=3;
      let armed = null;
      const twoStep = (btn, voice, fn) => K.tap(btn, ()=>{
        K.purun(btn);
        if(a3 && armed!==btn){ armed = btn; L.querySelectorAll('.donebtns .btn-c').forEach(x=>x.classList.toggle('armed', x===btn)); V.say(voice); return; }
        armed = null; L.querySelectorAll('.donebtns .btn-c').forEach(x=>x.classList.remove('armed')); fn();
      });
      twoStep(L.querySelector('#sredo'), S.split_redo_v, ()=>{ L.querySelector('#sdone').classList.remove('on'); K.splitReset(); goalUpd(0); hint.innerHTML = o.hintHTML || S.split_hint; V.say(intro); });
      twoStep(L.querySelector('#sok'), S.split_decide_v, ()=>{
        const counts = {}; Store.BOXES.forEach(b=>counts[b] = st.n[b]||0);
        L.remove(); resolve(counts);
      });
    });
  },

  /* ---------- おかねの はこ（数字は「おかね」の中だけ） ---------- */
  bank(){
    return new Promise(resolve=>{
      const m = Money.m, goal = m.goal, nx = Money.next(), a3 = Store.state.settings.age<=3;
      const shown = a3 ? ['tsukau','tameru'] : Store.BOXES;
      const gv = goal ? Money.goalView(m.boxes.tameru, Money.weeklyTameru(), goal) : null;
      const gtext = !gv ? '' : gv.kind==='reach' ? S.goal_reach : gv.kind==='nights' ? S.goal_nights.replace('%n', gv.n).replace(/<br>/g,' ') : gv.kind==='paydays' ? S.goal_paydays(gv.n) : gv.kind==='dream' ? S.goal_dream : S.goal_zero;
      const IC = {tsukau:'shoppingbags.png', tameru:'jar.png', fuyasu:'seedling.png', wakeru:'wrappedgift.png'};
      const BOXC = {tsukau:'--c:#FF9600;--l:#FFC15C;--o:#7A3B00', tameru:'--c:#1E9BF0;--l:#5CC8FF;--o:#0A3D6B', fuyasu:'--c:#4CBF1A;--l:#8EE03A;--o:#1F4D0A', wakeru:'--c:#B65CF0;--l:#DDA2FF;--o:#4A1670'};
      const L = el(`<div class="screen bankscr ${a3?'a3':''}">
        <div class="rays" style="top:330px;opacity:.8"></div><div class="sea" style="top:560px"></div>
        <div class="ov sand" style="left:-80px;top:470px;width:1184px;height:420px"></div><div class="ov grass" style="left:-40px;top:480px;width:1104px;height:400px"></div>
        <button class="btn-c blue listen" id="blisten" style="border-radius:50%"><span class="sp"><img src="img/speaker.png" alt=""></span></button>
        <div class="ribbon" style="top:20px">${S.bank_title}</div>
        ${a3 ? '<div class="piyo idle bkpiyo" data-piyo></div>' : `<div class="bktree"><div data-tree style="position:absolute;inset:0;${Money.treeStage()?'':'display:none'}"></div>${Money.treeStage()?'':'<img src="img/seedling.png" style="position:absolute;left:70px;top:120px;width:120px" alt="">'}
          ${[[60,60],[150,40],[100,110],[170,100],[40,120],[120,20]].slice(0, Money.apples()).map(([x,y])=>`<img class="ap" src="img/redapple.png" style="left:${x}px;top:${y}px" alt="">`).join('')}</div>
        ${Money.isSpecial() && m.bankStart ? `<div class="spbig">${S.bank_special}</div>` : ''}
        <div class="bknext">${nx ? esc(S.bank_next(nx.days)) : esc(S.bank_start)}</div>`}
        <div class="goal bkgoal" style="left:740px;right:auto;top:120px;width:250px;height:230px">${goal ? `<img class="toy" src="img/${goal.img}" style="left:72px;top:-26px;width:104px" alt=""><div class="t1 gname">${esc(S.goal_want(goal.name))}</div>
          <div class="t2 gtxt">${gtext}</div>
          <div class="bar" style="left:14px;right:14px;bottom:14px"><i style="width:${Math.min(100, m.boxes.tameru/goal.price*100)}%"></i></div>` : `<div class="t2" style="left:0;right:0;top:70px;text-align:center;font-size:22px;line-height:1.4">${S.goal_none}</div>`}</div>
        <div class="boxes bk ${shown.length<4?'few':''}">${shown.map(k=>`<div class="box" style="${BOXC[k]}"><div class="body"><div class="head">${S.box[k]}</div><img class="bkic" src="img/${IC[k]}" alt=""><div class="n big">${m.boxes[k]}えん</div></div></div>`).join('')}</div>
        <button class="btn-c green nextbtn" id="bnext"><span class="tt g">${S.next}</span></button>
      </div>`);
      LAYER().appendChild(L); K.hydrate(L);
      const say = S.bank_say + (!a3 && Money.flowers() ? '。 ' + S.bank_wakeru : '');
      V.say(say);
      K.tap(L.querySelector('#blisten'), ()=>V.again());
      K.tap(L.querySelector('#bnext'), ()=>{ L.remove(); resolve(); });
    });
  },

  /* ---------- りそくの ひ（a_reward）：実がなる→植える→また実がなる ---------- */
  reward(e){
    return new Promise(resolve=>{
      const parts = [Math.floor(e.amount/3), Math.floor(e.amount/3)]; parts.push(e.amount - parts[0] - parts[1]);
      const L = el(`<div class="screen rewardscr">
        <div class="rays" style="opacity:.6"></div>
        <img class="cloud" src="img/cloud.png" style="left:70px;top:330px;width:120px;opacity:.9" alt="">
        <img class="cloud" src="img/cloud.png" style="left:850px;top:250px;width:100px;opacity:.8;animation-delay:-5s" alt="">
        <div class="sea" style="top:520px"></div>
        <div class="ov sand" style="left:90px;top:440px;width:844px;height:400px"></div>
        <div class="ov hill"></div>
        <div class="glow"></div><div class="rays big"></div>
        <button class="btn-c blue listen" id="rlisten" style="border-radius:50%"><span class="sp"><img src="img/speaker.png" alt=""></span></button>
        <div class="ribbon" style="top:18px">${S.rw_title}</div>
        ${e.kind==='special' ? `<div class="spbig rw">${S.bank_special}</div>` : ''}
        <div class="capwrap"><div class="cap" id="cap">${S.rw_cap}</div></div>
        <div class="sumcard"><div class="h">${S.rw_base}</div><div class="v">${e.base}<small>えん</small></div><div style="height:10px"></div><div class="h">${S.rw_plus}</div><div class="v">+<span id="sum">0</span><small>えん</small></div></div>
        <div id="rtree"><div data-tree style="position:absolute;inset:0"></div>
          <img class="bud" src="img/blossom.png" style="left:92px;top:116px" alt=""><img class="bud" src="img/blossom.png" style="left:248px;top:96px" alt=""><img class="bud" src="img/blossom.png" style="left:170px;top:196px" alt="">
          <button class="fr" style="left:57px;top:76px"><img src="img/redapple.png" alt=""></button><button class="fr" style="left:213px;top:56px"><img src="img/redapple.png" alt=""></button><button class="fr" style="left:135px;top:156px"><img src="img/redapple.png" alt=""></button></div>
        <div id="plot"><div class="dirt"></div><img class="sprout" src="img/seedling.png" alt=""><div class="sap" data-tree></div>
          <img class="mini" src="img/redapple.png" style="left:50px;top:36px" alt=""><img class="mini" src="img/redapple.png" style="left:106px;top:66px" alt=""></div>
        <div class="piyo idle" data-piyo id="rhelper" style="position:absolute;left:84px;top:500px;width:120px;height:120px"></div>
        <button class="btn-c go sweep" id="cta" style="top:540px"><span class="tt y" style="color:#fff">${S.rw_cta}</span></button>
        <button class="btn-c green go" id="next" style="top:540px"><span class="tt g">${S.next}</span></button>
        <button class="skipq" id="skip"><span>${S.rw_skip}</span></button>
      </div>`);
      LAYER().appendChild(L); K.hydrate(L);
      const helper = L.querySelector('#rhelper');
      const cap = t => { V.say(t); };
      V.say(S.rw_cap);
      K.tap(L.querySelector('#rlisten'), ()=>{ K.restart(L.querySelector('#rlisten'),'talking'); V.again(); });
      K.reward({
        parts, floatText: v => `+${v}えん`,
        t_charge:S.rw_charge, t_open:S.rw_open(3), t_plant:S.rw_plant, t_again:S.rw_again,
        onPhase(p){ if(p==='open'||p==='end') helper.classList.add('happy'); if(p==='plant') helper.classList.remove('happy');
          const t = {charge:S.rw_charge, plant:S.rw_plant, end:S.rw_again}[p]; if(t) cap(t); if(p==='end') Money.markShown(e.id); },
        onFruit(){ K.purun(helper); },
        onAgain(){ K.confetti({x:512, y:300}); },
        onNext(){ Money.markShown(e.id); L.remove(); resolve(); }
      });
    });
  },

  /* ---------- 島を見回る（自動で：新しい仲間が来る→たねぴよが島を歩く→夕方→眠る。何を押しても反応する） ---------- */
  walk(){
    const s = Store.state.session;
    const newcomer = s && !s.arrived;
    const B = (k, x, y, inner) => { const b = BINFO[k]; return `<div class="bld deco-b tapbld ${k==='okane'?'money':''}" data-k="${k}" style="left:${x}px;top:${y}px;--c:${b.c};--l:${b.l};--d:${b.d};--o:${b.o}"><div class="inner"><i class="ped"></i>${inner}</div></div>`; };
    SCR().innerHTML = `<div class="screen walk">${islandHTML({tap:true})}
      <div class="plaza"></div>
      ${B('kangaeru',150,150,'<img class="house" src="img/castle.png" alt="">')}
      ${B('okane',646,146,`${moneyTreeHTML()}<div class="pig" data-pig></div>`)}
      ${B('kotoba',115,402,'<img class="house" src="img/housewithgarden.png" alt="">')}
      ${B('kazu',709,402,'<img class="house" src="img/school.png" alt="">')}
      ${residentsHTML('tapme walker', newcomer?1:0)}
      <button class="piyo idle center-me tour" data-piyo id="me"></button>
      <div class="dusk"></div>
      <button class="btn-c blue listen" id="listen" style="border-radius:50%"><span class="sp"><img src="img/speaker.png" alt=""></span></button>
      <div class="say-top"><div class="bubble" id="say">${S.walk_say}</div></div>
      <button class="btn-c go k-hide" id="gohome" style="top:470px"><span class="tt y" style="color:#fff">${S.walk_home}</span></button>
      ${parentBtnHTML()}</div>`;
    K.hydrate(SCR()); bindParent();
    const root = SCR().querySelector('.walk'), say = document.getElementById('say'), me = document.getElementById('me');
    const speak = t => { say.textContent = t; K.restart(say,'pop'); V.say(t); };
    const alive = () => root.isConnected;
    const pop = (node, text) => { // 押した物の上に小さな吹き出し
      const c = K.center(node); const b = el(`<div class="minisay" style="left:${Math.round(c.x)}px;top:${Math.round(c.y - c.h/2 - 12)}px">${esc(text)}</div>`);
      root.appendChild(b); setTimeout(()=>b.remove(), 1500);
    };
    if(newcomer){
      s.arrived = true; Store.state.residents = Math.min(RESIDENTS.length, Store.state.residents+1); Store.save();
      const n = root.querySelector('.newcomer');
      if(n){ // まん中に大きく出て、弾んでから持ち場へ歩く
        const to = {left:n.style.left, top:n.style.top};
        n.style.left = '450px'; n.style.top = '330px'; n.classList.add('arrive');
        setTimeout(()=>{ if(!alive()) return; const c = K.center(n); K.sparkle(c.x, c.y, {n:18, dist:120}); K.confetti({x:c.x, y:c.y, n:24}); speak(S.walk_new); }, 700);
        setTimeout(()=>{ if(!alive()) return; n.classList.remove('arrive'); n.classList.add('walkto'); n.style.left = to.left; n.style.top = to.top; }, 3200);
      } else setTimeout(()=>speak(S.walk_new), 700);
    } else setTimeout(()=>speak(S.walk_say), 400);
    K.listen(document.getElementById('listen'), say, me);
    // 何を押しても反応する
    root.addEventListener('click', e=>{
      const t = e.target.closest('.tapme, .tapbld, .bld .pig, #me');
      const st = K.stage.getBoundingClientRect(), k = st.width/1024;
      if(!t){ if(e.target.closest('button')) return; K.sparkle((e.clientX-st.left)/k, (e.clientY-st.top)/k, {n:7, dist:44}); return; }
      if(t.id==='me' || t.closest('#gohome, #listen, #pbtn')) return;
      const c = K.center(t); K.sparkle(c.x, c.y, {n:9, dist:64});
      if(t.classList.contains('resident')){ K.restart(t,'hop'); const w = rnd(S.walk_hi); pop(t, w); V.say(w, {noRepeat:true}); return; }
      if(t.classList.contains('pig')){ K.purun(t); pop(t, S.walk_tap.pig); V.say(S.walk_tap.pig, {noRepeat:true}); return; }
      if(t.classList.contains('tapbld')){ K.purun(t.querySelector('.inner')); V.say(S.bld_v[t.dataset.k], {noRepeat:true}); return; }
      const kind = t.dataset.say;
      if(kind==='palm'){ K.restart(t,'k-shake'); }
      else if(kind==='crab'){ t.animate([{transform:'translateX(0)'},{transform:'translateX(70px)'},{transform:'translateX(-20px)'},{transform:'translateX(0)'}],{duration:1200}); }
      else if(kind==='boat'){ t.animate([{transform:'translate(0,0) rotate(0)'},{transform:'translate(-30px,-10px) rotate(-8deg)'},{transform:'translate(0,0) rotate(0)'}],{duration:1100}); }
      else if(kind==='flower'){ t.animate([{transform:'scale(1)'},{transform:'scale(1.6) rotate(20deg)'},{transform:'scale(1)'}],{duration:700, easing:'cubic-bezier(.3,.7,.4,1.5)'}); }
      else K.purun(t);
      const w = kind==='item' ? (t.dataset.name || S.walk_tap.item) : (S.walk_tap[kind] || '');
      if(w){ pop(t, w); V.say(w, {noRepeat:true}); }
    });
    K.tap(me, ()=>{ K.purun(me); me.classList.add('happy'); pop(me, S.walk_tap.piyo); V.say(S.walk_tap.piyo, {noRepeat:true}); setTimeout(()=>me.classList.remove('happy'), 700); });
    // たねぴよが島を歩いて回る
    const TOUR = [[300,260],[560,190],[740,330],[600,470],[330,470],[452,178]];
    let ti = 0;
    const tour = () => { if(!alive() || root.classList.contains('evening')) return; const [x,y] = TOUR[ti++ % TOUR.length]; me.style.left = x+'px'; me.style.top = y+'px'; me.classList.toggle('flip', x < 452); Screens._tourT = setTimeout(tour, 4200); };
    clearTimeout(Screens._tourT); Screens._tourT = setTimeout(tour, newcomer ? 4600 : 1800);
    const secs = {5:40, 10:60, 15:90}[Store.state.settings.minutes] || 60;
    const gohome = document.getElementById('gohome');
    clearTimeout(Screens._walkT);
    Screens._walkT = setTimeout(()=>{
      if(!alive()) return;
      root.classList.add('evening'); clearTimeout(Screens._tourT); me.style.left = '452px'; me.style.top = '178px'; me.classList.add('yawn');
      speak(S.walk_evening); gohome.classList.remove('k-hide'); K.restart(gohome,'k-pop');
      // 押さなくても、少しすると自動で眠る（fix_list A3）
      Screens._walkT = setTimeout(()=>{ if(alive() && document.body.dataset.scr==='walk') Flow.toSleep(); }, 9000);
    }, secs*1000);
    K.tap(gohome, ()=>{ clearTimeout(Screens._walkT); Flow.toSleep(); });
  },

  /* ---------- ねる（キャラが眠って「おしまい」。「あと1回」ボタンはない。押すと すやすや） ---------- */
  sleep(){
    clearTimeout(Screens._tourT);
    const day = Store.day(), log = day.log.slice(-6);
    const last = log[log.length-1];
    const what = last ? `「${(Play.game(last.id)||{}).name || last.title}」を した` : S.sleep_default;
    SCR().innerHTML = `<div class="screen sleep night">${islandHTML()}${residentsHTML('asleep')}
      <div class="nightsky full"></div><img class="moon" src="img/crescentmoon.png" alt="">
      ${Array.from({length:14},(_,i)=>`<i class="twinkle" style="left:${(i*73+40)%1000}px;top:${30+(i*47)%220}px;animation-delay:${(i%5)*.4}s"></i>`).join('')}
      <div class="piyo idle startpiyo" data-piyo id="sp"></div>
      <img class="zzz k-hide" src="img/zzz.png" alt="">
      <div class="say-top"><div class="bubble" id="say"></div></div>
      <div class="talkcard"><div class="tc-h">${S.sleep_card}</div><div class="tc-i">${log.map(l=>BINFO[l.b] ? bicon(l.b) : '<img src="img/star.png" alt="">').join('')}</div><div class="tc-t">${esc(log.map(l=>(Play.game(l.id)||{}).name||l.title).join('・'))}</div></div>
      <div class="ribbon owari k-hide">${S.sleep_end}</div>
      ${parentBtnHTML()}</div>`;
    K.hydrate(SCR()); bindParent();
    const root = SCR().querySelector('.sleep'), say = document.getElementById('say'), p = document.getElementById('sp'), zzz = root.querySelector('.zzz');
    const t = S.sleep_say(what); say.textContent = t; V.say(t);
    setTimeout(()=>{ p.classList.add('yawn'); }, 1800);
    setTimeout(()=>{ if(!root.isConnected) return; p.classList.remove('idle','yawn'); p.classList.add('sleep'); zzz.classList.remove('k-hide'); }, 3600);
    setTimeout(()=>{ if(!root.isConnected) return; const r = root.querySelector('.owari'); r.classList.remove('k-hide'); K.restart(r,'k-pop'); for(let i=0;i<8;i++) setTimeout(()=>{ if(root.isConnected) K.sparkle(150+Math.random()*724, 60+Math.random()*200, {n:5, dist:30, colors:['#FFFFFF','#FFF6B0']}); }, i*180); }, 5200);
    // 押すと、そっと反応する（起こさない）
    root.addEventListener('click', e=>{
      if(e.target.closest('#pbtn')) return;
      if(e.target.closest('#sp')){ K.restart(zzz,'pop'); say.textContent = S.sleep_tap; K.restart(say,'pop'); V.say(S.sleep_tap, {noRepeat:true, rate:.8}); return; }
      const st = K.stage.getBoundingClientRect(), k = st.width/1024;
      K.sparkle((e.clientX-st.left)/k, (e.clientY-st.top)/k, {n:6, dist:36, colors:['#FFFFFF','#FFF6B0','#C9D8FF']});
      const r = e.target.closest('.resident'); if(r) K.restart(r,'wig');
    });
  }
};

/* 親ボタン（右上・どの子ども画面も同じ位置）。知らせがある時は小さな点だけ（数字は出さない） */
function parentBtnHTML(){ return `<button class="parent" id="pbtn"><div class="k"><img src="img/locked.png" alt="">${Money.needsParent()?'<i class="dot-badge"></i>':''}</div><span>おとな</span></button>`; }
function bindParent(){ const b = document.getElementById('pbtn'); if(b) K.tap(b, ()=>Parent.gate()); }
Screens.parentBtnHTML = parentBtnHTML;
})();
