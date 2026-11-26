/* 土台：画面の切り替え（#home など）と1回の流れ（3つ選ぶ→遊ぶ→見回る→ねる） */
(function(){
const BLD = ['kangaeru','okane','kotoba','kazu'];
const pad = n => String(n).padStart(2,'0');
const hhmm = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

const Flow = window.Flow = {
  ui: null, token: 0,
  /* 1日最大2回。2回目は親が許した時だけ */
  canStart(){
    const day = Store.day(), s = Store.state.settings;
    if(Store.state.session && Store.state.session.date===Store.ymd()) return true;
    if(day.started===0) return true;
    return day.started===1 && s.perDay>=2 && day.extra;
  },
  picksNeeded(){ return Store.state.settings.age<=3 ? 2 : 3; },
  lastPlayed(b){
    const days = Object.keys(Store.state.days).sort().reverse();
    for(const d of days){ const l = Store.state.days[d].log.filter(x=>x.b===b); if(l.length) return d + l[l.length-1].t; }
    return '';
  },
  omakase(){
    const first = (Money.pending() || Money.toShow().length) ? ['okane'] : [];
    const rest = Play.shuffle(BLD.filter(b=>!first.includes(b))).sort((a,b)=>this.lastPlayed(a).localeCompare(this.lastPlayed(b)));
    return [...first, ...rest];
  },
  start(picks){
    const st = Store.state, minutes = st.settings.minutes;
    const perB = minutes>=15 ? 2 : 1;
    const queue = [];
    for(const b of picks){
      if(b==='okane' && Money.toShow().length && !Money.pending()) queue.push({b, kind:'reward', id:''});
      const ids = Play.pick(b, perB);
      for(const id of ids) queue.push({b, kind:'act', id});
      if(b==='okane' && (Money.pending() || Money.toShow().length)) queue.push({b, kind:'bank', id:''});
    }
    const day = Store.day();
    day.started++;
    st.session = {date:Store.ymd(), no:day.started, picks, queue, i:0, stage:'play'};
    Store.save();
    App.go('play');
  },
  resume(){
    const s = Store.state.session;
    if(!s){ App.go('home'); return; }
    App.go(s.stage==='walk' ? 'walk' : s.stage==='sleep' ? 'sleep' : 'play');
  },
  budget(){ return {5:90, 10:180, 15:150}[Store.state.settings.minutes] || 180; },
  async runPlay(){
    const s = Store.state.session;
    if(!s || s.date!==Store.ymd()){ Store.state.session = null; Store.save(); App.go('start'); return; }
    const my = ++this.token;
    let prevB = null;
    while(s.i < s.queue.length){
      const q = s.queue[s.i];
      const cur = s.picks.indexOf(q.b);
      const ui = Screens.playFrame(s.picks, cur); this.ui = ui;
      if(q.b !== prevB){ await Screens.interstitial(q.b); prevB = q.b; }
      if(my !== this.token) return;
      if(q.kind==='act'){
        const g = Play.game(q.id);
        if(g){
          const r = await Play.run(g, ui, this.budget());
          if(my !== this.token) return;
          this.log(q.b, g, r);
        }
      } else if(q.kind==='reward'){
        for(const e of Money.toShow()){ await Screens.reward(e); if(my !== this.token) return; }
      } else if(q.kind==='bank'){
        await Screens.bank();
      }
      if(my !== this.token) return;
      s.i++; Store.save();
    }
    s.stage = 'walk'; Store.save();
    App.go('walk');
  },
  log(b, g, r){
    const day = Store.day(), st = Store.state;
    day.log.push({t:hhmm(), b, id:g.id, title:g.name, res:(r&&r.res)||''});
    const p = st.played[g.id] || {n:0, last:null};
    st.played[g.id] = {n:p.n+1, last:Store.ymd()};
    Store.save();
  },
  toSleep(){
    const st = Store.state, day = Store.day();
    if(st.session){ day.finished++; st.totals.sessions++; st.session = null; Store.save(); }
    App.go('sleep');
  },
  /* 親の画面から：いっしょに 分ける／りそくを 見る（勉強の回数には数えない） */
  async special(kind){
    const my = ++this.token;
    const ui = Screens.playFrame([], -1); this.ui = ui;
    if(kind==='split'){ const g = Play.game('okane.wakeru'); if(g && Money.pending()){ const r = await Play.run(g, ui, 600); if(my!==this.token) return; Store.day().log.push({t:hhmm(), b:'okane', id:g.id, title:g.name, res:r.res}); Store.save(); } }
    if(kind==='reward'){ for(const e of Money.toShow()){ await Screens.reward(e); if(my!==this.token) return; } }
    if(my!==this.token) return;
    await Screens.bank();
    if(my!==this.token) return;
    App.go('start');
  }
};

const App = window.App = {
  /* 親の画面とそこから開く画面（split・reward）は、戻るの履歴に残さない（戻るで親の画面に入れないように） */
  go(name){
    if(['parent','split','reward'].includes(name)){
      try { history.replaceState(null, '', '#'+name); } catch(e){}
      return this.render(name);
    }
    if(location.hash !== '#'+name) location.hash = '#'+name;
    else this.render(name);
  },
  render(name){
    V.stop();
    Flow.token++;
    clearTimeout(Screens._walkT);
    document.getElementById('layer').innerHTML = '';
    document.getElementById('modal').innerHTML = '';
    document.querySelectorAll('#stage > .flyer, #stage > .spk, #stage > .dot').forEach(e=>e.remove());
    document.body.dataset.scr = name;
    if(name!=='parent') Parent.close();                       // 親の画面（と関門）を閉じる
    if(!['parent','split','reward'].includes(name)) Parent.lock(); // 子どもの画面に戻ったら、親の画面はまた関門から
    switch(name){
      case 'home': return Screens.home();
      case 'play': return Flow.runPlay();
      case 'walk': return Store.state.session ? Screens.walk() : this.go('start');
      case 'sleep': return Screens.sleep();
      case 'parent': return Parent.show();
      // 子どもに端末を渡す画面。入った時点で鍵を閉める（ここから親の画面へは必ず関門から）
      case 'split': if(!Parent.ok()) return this.go('start'); Parent.lock(); return Flow.special('split');
      case 'reward': if(!Parent.ok()) return this.go('start'); Parent.lock(); return Flow.special('reward');
      default: return Screens.start();
    }
  },
  async boot(){
    Store.load();
    Money.accrue();
    await Play.load();
    addEventListener('hashchange', ()=>this.render(location.hash.slice(1) || 'start'));
    // 最初は必ず「はじめる」（iPad は最初のタップまで音が出せない）
    if(location.hash && location.hash !== '#start') history.replaceState(null, '', '#start');
    this.render('start');
    document.body.classList.add('ready');
  }
};
App.boot();
})();
