/* 共通の動き：舞台の拡大縮小・コインの弧・ぷるん・キラキラ・数え上げ・1000円を分ける */
(function(){
const S = document.getElementById('stage');
const K = window.K = {stage:S};

/* 舞台：等倍。画面が小さい時だけ縮める */
function fit(){
  const sc = Math.min(innerWidth/1024, innerHeight/768);
  S.style.transform = Math.abs(sc-1)>.001 ? `scale(${sc})` : '';
  K.sc = sc;
}
addEventListener('resize', fit); fit();

K.wait = ms => new Promise(r=>setTimeout(r,ms));
K.sc = 1;
/* 要素の中心（舞台の座標） */
K.center = (el, ox=.5, oy=.5) => {
  const s = S.getBoundingClientRect(), r = el.getBoundingClientRect(), k = s.width/1024;
  return {x:(r.left - s.left + r.width*ox)/k, y:(r.top - s.top + r.height*oy)/k, w:r.width/k, h:r.height/k};
};
K.restart = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
K.purun = el => K.restart(el, 'purun');

/* ---- ベクターの主役（Fluent と同じ粘土の質感：左上の光・つや・下の濃い面） ---- */
const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<radialGradient id="k-leaf" cx=".34" cy=".28" r=".8"><stop offset="0" stop-color="#D2F99A"/><stop offset=".3" stop-color="#9AE563"/><stop offset=".7" stop-color="#5FC040"/><stop offset="1" stop-color="#3C9A2F"/></radialGradient>
<linearGradient id="k-trunk" x1="0" x2="1"><stop offset="0" stop-color="#C38A57"/><stop offset=".55" stop-color="#9A6236"/><stop offset="1" stop-color="#6E4122"/></linearGradient>
<radialGradient id="k-pink" cx=".34" cy=".26" r=".85"><stop offset="0" stop-color="#FFE3EC"/><stop offset=".3" stop-color="#FFB3CD"/><stop offset=".72" stop-color="#F784AE"/><stop offset="1" stop-color="#D65B8C"/></radialGradient>
<radialGradient id="k-pinkd" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#FFB3CD"/><stop offset="1" stop-color="#D65B8C"/></radialGradient>
<radialGradient id="k-snout" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#FFD2E1"/><stop offset=".6" stop-color="#FF9DC0"/><stop offset="1" stop-color="#E5719D"/></radialGradient>
<radialGradient id="k-gold" cx=".34" cy=".28" r=".8"><stop offset="0" stop-color="#FFF6C2"/><stop offset=".45" stop-color="#FFD84A"/><stop offset="1" stop-color="#E09A10"/></radialGradient>
<filter id="k-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
</defs></svg>`;
document.body.insertAdjacentHTML('afterbegin', DEFS);
const BLOBS = [[128,62,52],[78,100,46],[178,100,46],[92,146,44],[164,146,44],[128,120,56]];
K.treeSVG = () => `<svg class="vtree" viewBox="0 0 256 256" width="100%" height="100%" overflow="visible">
<ellipse cx="128" cy="242" rx="66" ry="10" fill="rgba(30,70,20,.22)"/>
<path d="M113 150 C113 192 109 214 98 238 Q128 247 158 238 C147 214 143 192 143 150 Z" fill="url(#k-trunk)"/>
<path d="M120 166 C120 198 118 216 112 232" stroke="rgba(255,255,255,.28)" stroke-width="6" fill="none" stroke-linecap="round"/>
<g fill="#3A8E2E">${BLOBS.map(([x,y,r])=>`<circle cx="${x}" cy="${y+9}" r="${r}"/>`).join('')}</g>
<g>${BLOBS.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="url(#k-leaf)"/>`).join('')}</g>
<ellipse cx="104" cy="44" rx="26" ry="13" fill="#fff" opacity=".55" filter="url(#k-blur)" transform="rotate(-25 104 44)"/>
<ellipse cx="62" cy="92" rx="12" ry="7" fill="#fff" opacity=".4" filter="url(#k-blur)" transform="rotate(-30 62 92)"/>
</svg>`;
K.pigSVG = () => `<svg class="vpig" viewBox="0 0 256 230" width="100%" height="100%" overflow="visible">
<ellipse cx="124" cy="214" rx="92" ry="11" fill="rgba(60,20,40,.2)"/>
<g fill="url(#k-pinkd)"><rect x="62" y="160" width="30" height="48" rx="14"/><rect x="96" y="168" width="30" height="42" rx="14"/><rect x="142" y="168" width="30" height="42" rx="14"/><rect x="174" y="160" width="30" height="48" rx="14"/></g>
<path d="M30 118 c-18 -6 -16 -28 2 -24 c12 3 4 18 -8 12" stroke="#E5719D" stroke-width="7" fill="none" stroke-linecap="round"/>
<path d="M70 62 Q58 18 104 40 Z" fill="url(#k-pinkd)" stroke="url(#k-pinkd)" stroke-width="10" stroke-linejoin="round"/>
<path d="M150 40 Q186 14 186 62 Z" fill="url(#k-pinkd)" stroke="url(#k-pinkd)" stroke-width="10" stroke-linejoin="round"/>
<ellipse cx="124" cy="122" rx="98" ry="78" fill="url(#k-pink)"/>
<rect x="96" y="50" width="58" height="13" rx="6.5" fill="#A93A66"/><rect x="100" y="52" width="50" height="5" rx="2.5" fill="#7E2449"/>
<ellipse cx="212" cy="130" rx="26" ry="30" fill="url(#k-snout)"/>
<ellipse cx="205" cy="124" rx="5" ry="8" fill="#B8456F"/><ellipse cx="220" cy="124" rx="5" ry="8" fill="#B8456F"/>
<ellipse cx="174" cy="96" rx="8" ry="11" fill="#2B1D2A"/><circle cx="171" cy="92" r="3.6" fill="#fff"/>
<ellipse cx="174" cy="132" rx="14" ry="8" fill="#FF4F86" opacity=".38"/>
<ellipse cx="86" cy="80" rx="36" ry="18" fill="#fff" opacity=".6" filter="url(#k-blur)" transform="rotate(-20 86 80)"/>
<path d="M44 150 Q124 214 204 150" stroke="rgba(160,40,90,.12)" stroke-width="16" fill="none"/>
</svg>`;
K.hydrate = (root=document) => {
  root.querySelectorAll('[data-tree]').forEach(e=>{ if(!e.firstChild) e.innerHTML=K.treeSVG(); });
  root.querySelectorAll('[data-pig]').forEach(e=>{ if(!e.firstChild) e.innerHTML=K.pigSVG(); });
  root.querySelectorAll('[data-piyo]').forEach(e=>{ if(!e.querySelector('.body')) K.piyo(e); });
};

/* もう一回きく：押すと吹き出しが弾み、キャラがぷるん（音は本番で） */
K.listen = (btn, bubble, chara) => K.tap(btn, ()=>{ K.restart(btn,'talking'); if(bubble) K.restart(bubble,'pop'); if(chara){ K.purun(chara); } if(window.V) V.again(); });

/* ひよこの部品を作る */
K.piyo = (el) => {
  el.classList.add('piyo');
  el.innerHTML = `<i class="shadow"></i><img class="body" src="img/chickf.png" alt=""><i class="cv l"></i><i class="cv r"></i>
  <i class="ck l"></i><i class="ck r"></i><i class="eye l"></i><i class="eye r"></i><img class="sprout" src="img/seedling.png" alt="">`;
};

/* キラキラ：白〜金の星を外へ広げて消す（0.6秒） */
K.sparkle = (x, y, o={}) => {
  const n = o.n||9, dist = o.dist||70, cols = o.colors||['#FFFFFF','#FFE14D','#FFF6B0','#FFC21A'];
  for(let i=0;i<n;i++){
    const star = i%3!==2, e = document.createElement('i');
    e.className = star?'spk':'dot';
    e.style.left = x+'px'; e.style.top = y+'px';
    e.style.background = cols[i%cols.length];
    const sz = (o.size||1)*(star? (0.7+Math.random()*0.8) : (0.6+Math.random()*0.6));
    S.appendChild(e);
    const a = (i/n)*Math.PI*2 + Math.random()*.5, d = dist*(.6+Math.random()*.6);
    e.animate([
      {transform:`translate(0,0) scale(${sz*.2}) rotate(0deg)`, opacity:1},
      {transform:`translate(${Math.cos(a)*d*.7}px,${Math.sin(a)*d*.7}px) scale(${sz}) rotate(90deg)`, opacity:1, offset:.55},
      {transform:`translate(${Math.cos(a)*d}px,${Math.sin(a)*d + 10}px) scale(0) rotate(160deg)`, opacity:0}
    ], {duration:(o.dur||650)+Math.random()*150, easing:'cubic-bezier(.2,.7,.3,1)'}).onfinish = ()=>e.remove();
  }
};
/* 紙ふぶき（お祝い） */
K.confetti = (o={}) => {
  const cols = o.colors||['#FFC800','#FF4B4B','#1CB0F6','#58CC02','#CE82FF','#FF9600'];
  for(let i=0;i<(o.n||46);i++){
    const e = document.createElement('i'); e.className='dot';
    const w = 10+Math.random()*10, h = o.round? w : 6+Math.random()*8;
    Object.assign(e.style,{left:(o.x??512)+'px',top:(o.y??260)+'px',width:w+'px',height:h+'px',borderRadius:o.round?'50%':'3px',background:cols[i%cols.length]});
    S.appendChild(e);
    const a = -Math.PI/2 + (Math.random()-.5)*Math.PI*1.3, v = 260+Math.random()*320;
    const dx = Math.cos(a)*v, dy = Math.sin(a)*v;
    e.animate([
      {transform:'translate(0,0) rotate(0)',opacity:1},
      {transform:`translate(${dx*.8}px,${dy*.8}px) rotate(${Math.random()*360}deg)`,opacity:1,offset:.45},
      {transform:`translate(${dx}px,${dy+520}px) rotate(${Math.random()*720}deg)`,opacity:0}
    ],{duration:1700+Math.random()*700,easing:'cubic-bezier(.15,.6,.4,1)'}).onfinish=()=>e.remove();
  }
};

/* 弧を描いて飛ぶ（2次ベジェ・easeInOutCubic）。r_gameui 3-6 のコインの作り方 */
const eio = t => t<.5 ? 4*t*t*t : 1-Math.pow(-2*t+2,3)/2;
K.fly = (node, from, to, o={}) => new Promise(res=>{
  const dur = o.dur||620, lift = o.lift??170;
  const c = {x:(from.x+to.x)/2 + (o.spread? (Math.random()-.5)*o.spread : 0), y:Math.min(from.y,to.y) - lift};
  node.classList.add('flyer'); S.appendChild(node);
  const w = node.offsetWidth, h = node.offsetHeight, s0 = o.s0??1, s1 = o.s1??.55;
  const t0 = performance.now();
  (function step(now){
    let t = Math.min(1,(now-t0)/dur), e = eio(t);
    const x = (1-e)*(1-e)*from.x + 2*(1-e)*e*c.x + e*e*to.x;
    const y = (1-e)*(1-e)*from.y + 2*(1-e)*e*c.y + e*e*to.y;
    const s = s0 + (s1-s0)*e;
    const rot = (o.rot??25)*Math.sin(e*Math.PI);
    node.style.transform = `translate(${x-w/2}px,${y-h/2}px) scale(${s}) rotate(${rot}deg)`;
    if(t<1) requestAnimationFrame(step); else { if(!o.keep) node.remove(); res(); }
  })(t0);
});

/* 数え上げ（1秒） */
K.count = (el, from, to, ms=1000, fmt=v=>v) => new Promise(res=>{
  const t0 = performance.now();
  (function step(now){
    const t = Math.min(1,(now-t0)/ms);
    el.textContent = fmt(Math.round(from + (to-from)*(1-Math.pow(1-t,3))));
    if(t<1) requestAnimationFrame(step); else res();
  })(t0);
});

/* 文字が枠からはみ出す時は、言葉の途中で折らずに字を小さくする（fix_list C13） */
const FIT = '.ptext, .tt, .iname, .cmp-l, .plabel';
K.fit = (root=S) => {
  const k = S.getBoundingClientRect().width/1024 || 1;
  root.querySelectorAll(FIT).forEach(e=>{
    if(!e.isConnected || e.closest('.k-hide')) return;
    const box = e.closest('button, .card') || e.parentElement; if(!box) return;
    const over = () => {
      const r = e.getBoundingClientRect(), q = box.getBoundingClientRect(), cs = getComputedStyle(box);
      if(r.width < 1 || q.width < 1) return false;
      const pl = (parseFloat(cs.paddingLeft)+parseFloat(cs.borderLeftWidth))*k, pr = (parseFloat(cs.paddingRight)+parseFloat(cs.borderRightWidth))*k;
      return e.scrollWidth > e.clientWidth + 1 || r.left < q.left + pl - 1 || r.right > q.right - pr + 1;
    };
    let fs = parseFloat(getComputedStyle(e).fontSize), n = 0;
    while(over() && fs > 14 && n++ < 24){ fs -= 2; e.style.fontSize = fs + 'px'; }
  });
};
let fitQ = 0;
const fx = n => n.nodeType===1 && (n.classList.contains('spk') || n.classList.contains('dot') || n.classList.contains('flyer') || n.classList.contains('float'));
new MutationObserver(ms=>{ if(fitQ) return; if(ms.every(m=>m.type==='childList' && [...m.addedNodes, ...m.removedNodes].every(fx))) return; fitQ = requestAnimationFrame(()=>{ fitQ = 0; K.fit(); }); }).observe(S, {childList:true, subtree:true, characterData:true});

/* 押した時の反応を統一（指を離した時に動く） */
K.tap = (el, fn) => {
  el.addEventListener('click', ev => { fn(ev, el); });
};

/* ---------- 1000円を分ける（3案共通の動き。見た目は各案の CSS） ----------
   cfg: {onLand(k, n, box), onDone(), coinCls}
   .coin（トレイの100円玉）・.box[data-k]（箱。中に .mouth .n .stack） */
K.split = (cfg={}, root=document) => {
  const coins = [...root.querySelectorAll('.tray .coin')];
  const boxes = [...root.querySelectorAll('.box[data-k]')];
  const st = {sel:null, n:{}, left:coins.length, busy:0};
  boxes.forEach(b=>st.n[b.dataset.k]=0);
  const remain = () => coins.filter(c=>!c.classList.contains('gone'));
  function select(c){
    if(st.sel) st.sel.classList.remove('sel');
    st.sel = c;
    if(c){ c.classList.add('sel'); boxes.forEach(b=>b.classList.add('invite')); }
    else boxes.forEach(b=>b.classList.remove('invite'));
  }
  async function send(c, box){
    c.classList.add('gone'); c.classList.remove('sel','drag'); c.style.transform='';
    select(null);
    const from = K.center(c), mouth = box.querySelector('.mouth')||box, to = K.center(mouth);
    const f = document.createElement('div'); f.className = 'c100';
    st.busy++;
    await K.fly(f, from, to, {dur:600, lift:150, s1:.5});
    st.busy--;
    const k = box.dataset.k; st.n[k]++;
    K.purun(box.querySelector('.body')||box);
    K.sparkle(to.x, to.y, {n:10, dist:80});
    const stack = box.querySelector('.stack, .bagcoins');
    if(stack){ const m = document.createElement('i'); m.className='disc'; stack.appendChild(m); m.animate([{transform:'translateY(-40px) scale(1.15)'},{transform:'translateY(0) scale(1)'}],{duration:320,easing:'cubic-bezier(.3,.7,.4,1.5)'}); }
    box.style.setProperty('--n', st.n[k]); box.classList.add('has');
    const grow = box.querySelector('.grow'); if(grow) K.restart(grow,'purun');
    const nEl = box.querySelector('.n');
    if(nEl){ K.count(nEl, (st.n[k]-1)*100, st.n[k]*100, 500, v=>v+'えん'); K.restart(nEl,'bump'); }
    cfg.onLand && cfg.onLand(k, st.n[k], box, st);
    if(remain().length===0 && !st.busy && !st.finished){ st.finished=true; cfg.onDone && cfg.onDone(st); }
  }
  coins.forEach(c=>{
    let sx, sy, drag=false, home=null;
    c.addEventListener('pointerdown', e=>{ if(c.classList.contains('gone')) return; sx=e.clientX; sy=e.clientY; drag=false; c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', e=>{
      if(sx==null) return;
      const k = K.sc||1, dx=(e.clientX-sx)/k, dy=(e.clientY-sy)/k;
      if(!drag && Math.hypot(dx,dy)>10){ drag=true; c.classList.add('drag'); select(c); }
      if(drag) c.style.transform = `translate(${dx}px,${dy}px) scale(1.1)`;
    });
    c.addEventListener('pointerup', e=>{
      if(sx==null) return; sx=null;
      if(c.classList.contains('gone')) return;
      if(drag){
        const hit = boxes.find(b=>{const r=b.getBoundingClientRect();return e.clientX>r.left&&e.clientX<r.right&&e.clientY>r.top&&e.clientY<r.bottom});
        if(hit){ send(c, hit); }
        else { c.classList.remove('drag'); c.style.transform=''; select(null); }
        return;
      }
      if(st.sel===c){ select(null); return; }
      select(c); K.purun(c);
    });
  });
  boxes.forEach(b=>b.addEventListener('click', ()=>{
    const c = st.sel || remain()[0];
    if(!c){ K.purun(b.querySelector('.body')||b); return; }
    send(c, b);
  }));
  K.splitReset = () => {
    coins.forEach(c=>{c.classList.remove('gone','sel','drag');c.style.transform='';});
    boxes.forEach(b=>{ st.n[b.dataset.k]=0; b.style.setProperty('--n',0); b.classList.remove('has'); const s=b.querySelector('.stack, .bagcoins'); if(s) s.innerHTML=''; const n=b.querySelector('.n'); if(n) n.textContent='0えん'; });
    st.finished=false; cfg.onReset && cfg.onReset(st);
  };
  K.splitState = st;
  return st;
};
})();

/* ---------- ごほうびの瞬間（3案共通の流れ。N3TWORK の6段） ----------
   ①自分で押す ②短い組み立て ③間 ④開く（実がなる） ⑤自分のペースで（実を植える） ⑥次へ */
(function(){
const $ = s => document.querySelector(s);
K.reward = (o={}) => {
  const tree=$('#rtree'), fr=[...document.querySelectorAll('#rtree .fr')], cta=$('#cta'), plot=$('#plot'), cap=$('#cap'), next=$('#next'), skip=$('#skip'), sum=$('#sum');
  const sprout=plot.querySelector('.sprout'), sap=plot.querySelector('.sap'), mini=[...plot.querySelectorAll('.mini')], buds=[...document.querySelectorAll('#rtree .bud')];
  let phase='idle';
  const say = t => { if(!cap) return; cap.innerHTML=t; K.restart(cap,'k-pop'); };
  const P = n => { phase=n; document.body.dataset.phase=n; o.onPhase && o.onPhase(n); };
  fr.forEach(f=>f.classList.add('k-hide'));
  [sprout,sap,...mini].forEach(e=>e&&e.classList.add('k-hide'));
  next.classList.add('k-hide');
  async function start(){
    if(phase!=='idle') return; P('charge');
    cta.classList.add('k-hide');
    say(o.t_charge||'わあ…！');
    K.restart(tree,'k-shake'); await K.wait(650); K.restart(tree,'k-shake'); await K.wait(650);
    P('pause'); await K.wait(350);
    P('open');
    for(let i=0;i<fr.length;i++){
      const f=fr[i]; f.classList.remove('k-hide'); K.restart(f,'k-grow'); if(buds[i]) buds[i].classList.add('k-hide');
      const c=K.center(f); K.sparkle(c.x,c.y,{n:10,dist:70,colors:o.sparkCols});
      const parts=o.parts||fr.map(()=>o.per||5), acc=parts.slice(0,i).reduce((a,b)=>a+b,0);
      if(sum){ K.count(sum,acc,acc+parts[i],350,v=>v); K.restart(sum,'k-pop'); }
      const ftxt = o.floatText ? (typeof o.floatText==='function' ? o.floatText(parts[i]) : o.floatText) : null;
      if(ftxt){ const t=document.createElement('div'); t.className='float'; t.textContent=ftxt; K.stage.appendChild(t); t.style.left=(c.x-t.offsetWidth/2)+'px'; t.style.top=(c.y-40)+'px'; t.animate([{transform:'translateY(10px) scale(.9)',opacity:0},{transform:'translateY(-10px) scale(1.1)',opacity:1,offset:.25},{transform:'translateY(-60px) scale(1)',opacity:0}],{duration:1300,easing:'ease-out'}).onfinish=()=>t.remove(); }
      o.onFruit && o.onFruit(i,f);
      await K.wait(520);
    }
    say(o.t_open||`みが ${fr.length}こ なったよ`);
    await K.wait(1100);
    P('plant'); say(o.t_plant||'みを おして うえてみよう');
    fr.forEach(f=>f.classList.add('k-tapme'));
  }
  async function plant(f){
    if(phase!=='plant') return; P('growing');
    fr.forEach(x=>x.classList.remove('k-tapme'));
    const from=K.center(f), to=K.center(plot,.5,.62);
    const im=f.querySelector('img')||f, gw=K.center(im).w; const ghost=im.cloneNode(); ghost.className=''; ghost.style.cssText=`width:${gw}px`;
    f.style.visibility='hidden';
    await K.fly(ghost,from,to,{dur:700,lift:190,s1:.8,rot:200});
    K.purun(plot); K.sparkle(to.x,to.y,{n:8,dist:60,colors:['#FFFFFF','#C7F28A','#FFE14D']});
    await K.wait(250);
    sprout.classList.remove('k-hide'); K.restart(sprout,'k-grow'); await K.wait(800);
    sprout.classList.add('k-hide'); sap.classList.remove('k-hide'); K.restart(sap,'k-grow');
    const c=K.center(sap,.5,.4); K.sparkle(c.x,c.y,{n:12,dist:90,colors:['#FFFFFF','#C7F28A','#7ED957','#FFE14D']});
    await K.wait(800);
    for(const m of mini){ m.classList.remove('k-hide'); K.restart(m,'k-grow'); const mc=K.center(m); K.sparkle(mc.x,mc.y,{n:10,dist:60}); await K.wait(380); }
    say(o.t_again||'うえた みから また みが なったよ');
    o.onAgain && o.onAgain();
    await K.wait(500);
    P('end'); next.classList.remove('k-hide'); K.restart(next,'k-pop');
  }
  function toEnd(){
    fr.forEach((f,i)=>{f.classList.remove('k-hide','k-tapme'); if(i===0) f.style.visibility='hidden';});
    cta.classList.add('k-hide'); sprout.classList.add('k-hide'); sap.classList.remove('k-hide'); mini.forEach(m=>m.classList.remove('k-hide'));
    if(sum) sum.textContent=(o.parts||fr.map(()=>o.per||5)).reduce((a,b)=>a+b,0); buds.forEach(b=>b.classList.add('k-hide'));
    say(o.t_again||'うえた みから また みが なったよ'); o.onAgain && o.onAgain(true);
    P('end'); next.classList.remove('k-hide');
  }
  K.tap(cta,start); K.tap(tree,()=>{ if(phase==='idle') start(); else if(phase==='plant'){} });
  fr.forEach(f=>f.addEventListener('click',e=>{e.stopPropagation(); plant(f);}));
  skip && K.tap(skip,toEnd);
  K.tap(next,()=>{ o.onNext ? o.onNext() : location.reload(); });
  P('idle');
  K.rw={start,plant:()=>plant(fr[0]),toEnd};
};
const st=document.createElement('style');
st.textContent=`.k-hide{visibility:hidden!important;pointer-events:none!important}
.k-pop{animation:popin .32s cubic-bezier(.34,1.56,.64,1)}
@keyframes k-shake{0%,100%{transform:rotate(0)}15%{transform:rotate(-3deg) scale(1.02)}35%{transform:rotate(3deg) scale(1.03)}55%{transform:rotate(-2deg)}75%{transform:rotate(1.5deg)}}
.k-shake{animation:k-shake .6s ease;transform-origin:50% 95%}
@keyframes k-grow{0%{transform:scale(.15)}55%{transform:scale(1.25,.9)}75%{transform:scale(.94,1.08)}100%{transform:scale(1)}}
.k-grow{animation:k-grow .6s cubic-bezier(.3,.7,.4,1.5) both;transform-origin:50% 100%}
@keyframes k-tapme{0%,100%{transform:scale(1);filter:drop-shadow(0 0 0 #fff)}50%{transform:scale(1.14);filter:drop-shadow(0 0 10px #FFF6A0)}}
.k-tapme{animation:k-tapme 1s ease-in-out infinite;cursor:pointer;pointer-events:auto}`;
document.head.appendChild(st);
})();
