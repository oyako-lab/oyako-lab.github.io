/* お金の計算（家族銀行・目標・おこづかい帳）。円単位で切り捨て。記録を残す */
(function(){
const {ymd, parseYmd, uid} = Store;
const DAY = 86400000;

/* 決まり：5歳は週5%を12週（とくべつな りそく）→ その後は月1% */
const RULE = { specialRate: 0.05, specialWeeks: 12, normalRate: 0.01 };

const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate()+n); return ymd(d); };
const addMonths = (s, n) => {
  const d = parseYmd(s), day = d.getDate();
  const t = new Date(d.getFullYear(), d.getMonth()+n, 1);
  const last = new Date(t.getFullYear(), t.getMonth()+1, 0).getDate();
  t.setDate(Math.min(day, last));
  return ymd(t);
};
const daysBetween = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / DAY);

/* 利息の日の一覧（start から順に。必要な所まで） */
function dueDates(start, until){
  const out = [];
  if(!start) return out;
  for(let k=1; k<=RULE.specialWeeks; k++){
    const d = addDays(start, 7*k);
    out.push({due:d, kind:'special', rate:RULE.specialRate});
    if(d > until) return out;
  }
  const base = addDays(start, 7*RULE.specialWeeks);
  for(let m=1; m<600; m++){
    const d = addMonths(base, m);
    out.push({due:d, kind:'normal', rate:RULE.normalRate});
    if(d > until) return out;
  }
  return out;
}

const M = window.Money = {
  RULE, addDays, addMonths, daysBetween,
  get m(){ return Store.state.money; },

  /* 今日までに来た利息の日を記録する（その時のふやす箱の残高で計算・切り捨て） */
  accrue(today = ymd()){
    const m = this.m;
    if(!m.bankStart) return [];
    const made = [];
    for(const x of dueDates(m.bankStart, today)){
      if(x.due > today) break;
      if(m.accruedUntil && x.due <= m.accruedUntil) continue;
      const base = m.boxes.fuyasu, amount = Math.floor(base * x.rate);
      if(amount > 0){
        const e = {id:uid(), due:x.due, kind:x.kind, rate:x.rate, base, amount, createdAt:today, paidAt:null, paidBy:'', shown:false};
        m.interest.push(e); made.push(e);
      }
      m.accruedUntil = x.due;
    }
    if(made.length) Store.save();
    return made;
  },
  unpaid(){ return this.m.interest.filter(i=>!i.paidAt); },
  /* 親が「払った」を押す → ふやす箱に入る（実からまた実＝複利） */
  pay(id, by){
    const e = this.m.interest.find(i=>i.id===id);
    if(!e || e.paidAt) return null;
    e.paidAt = ymd(); e.paidBy = by||''; e.shown = false;
    this.m.boxes.fuyasu += e.amount;
    Store.save();
    return e;
  },
  /* 子どもにまだ見せていない「払った利息」 */
  toShow(){ return this.m.interest.filter(i=>i.paidAt && !i.shown); },
  markShown(id){ const e = this.m.interest.find(i=>i.id===id); if(e){ e.shown = true; Store.save(); } },
  paidTotal(){ return this.m.interest.filter(i=>i.paidAt).reduce((a,i)=>a+i.amount, 0); },

  /* 次の利息の日（今日より後）と見込みの額 */
  next(today = ymd()){
    const m = this.m;
    if(!m.bankStart) return null;
    const x = dueDates(m.bankStart, addDays(today, 400)).find(d=>d.due > today);
    if(!x) return null;
    return {...x, days: daysBetween(today, x.due), estimate: Math.floor(m.boxes.fuyasu * x.rate)};
  },
  /* いまは「とくべつな りそく」の期間か */
  isSpecial(today = ymd()){
    const s = this.m.bankStart;
    if(!s) return true; // まだ始まっていない＝始まれば特別から
    return today < addDays(s, 7*RULE.specialWeeks);
  },
  weekOf(today = ymd()){
    const s = this.m.bankStart; if(!s) return 0;
    return Math.min(RULE.specialWeeks, Math.floor(daysBetween(s, today)/7)+1);
  },

  /* 1000円を渡した（親） */
  give(by, date = ymd()){
    const a = {id:uid(), date, by:by||'', amount:this.weeklyAmount(), split:null, splitAt:null, feel:''};
    this.m.allowances.push(a); Store.save(); return a;
  },
  pending(){ return this.m.allowances.find(a=>!a.splitAt) || null; },
  givenThisWeek(today = ymd()){
    const d = parseYmd(today), dow = (d.getDay()+6)%7; // 月曜はじまり
    const mon = addDays(today, -dow);
    return this.m.allowances.some(a=>a.date >= mon && a.date <= today);
  },
  /* 分け終わった（本番）。n は100円玉の枚数 */
  applySplit(allowanceId, counts){
    const a = this.m.allowances.find(x=>x.id===allowanceId);
    if(!a || a.splitAt) return null;
    const split = {}; let sum = 0;
    for(const b of Store.BOXES){ split[b] = Math.max(0, Math.floor(counts[b]||0))*100; sum += split[b]; }
    if(sum !== a.amount) return null;
    a.split = split; a.splitAt = ymd();
    for(const b of Store.BOXES) this.m.boxes[b] += split[b];
    this.m.wakeruEver += split.wakeru;
    if(split.fuyasu > 0 && !this.m.bankStart){ this.m.bankStart = ymd(); this.m.accruedUntil = ymd(); }
    this.m.justSplit = true;
    Store.save();
    return a;
  },
  /* つかった（親が記録）。残高より多くは引かない */
  spend(box, amount, by, memo){
    amount = Math.floor(Number(amount));
    if(!Store.BOXES.includes(box) || !(amount>0)) return '金額を入れてください';
    if(amount > this.m.boxes[box]) return '残高より多い金額です';
    this.m.boxes[box] -= amount;
    this.m.spends.push({id:uid(), date:ymd(), by:by||'', box, amount, memo:(memo||'').slice(0,30)});
    Store.save(); return null;
  },

  /* ためる：毎週の額（直近の分け方）から「あと何回ねたら」 */
  weeklyTameru(){
    const done = this.m.allowances.filter(a=>a.splitAt);
    return done.length ? done[done.length-1].split.tameru : 0;
  },
  /* 毎週の額：3歳も5歳も1000円（100円玉10枚）。「1000えん」と言うなら10枚（fix_list A4） */
  weeklyAmount(){ return this.m.weekly || 1000; },
  /* 本物の箱に入れた（親が押す）。記録そのものは「これで きめる」の時に済んでいる */
  markReal(allowanceId){ const a = this.m.allowances.find(x=>x.id===allowanceId); if(a && !a.realAt){ a.realAt = ymd(); Store.save(); } return a; },
  /* 次に渡す日まで何日か（渡す曜日＝直近に渡した日の曜日） */
  daysToPayday(today = ymd()){
    const a = this.m.allowances[this.m.allowances.length-1];
    if(!a) return 7;
    const wd = parseYmd(a.date).getDay(), td = parseYmd(today).getDay();
    return ((wd - td) + 7) % 7 || 7;
  },
  /* あと何回ねたら（content_spec：次の渡す日までの日数＋(週数−1)×7。利息は入れない） */
  nights(saved, perWeekYen, goal = this.m.goal, today = ymd()){
    if(!goal) return null;
    const remainCoins = Math.ceil((goal.price - saved) / 100);
    if(remainCoins <= 0) return 0;
    const per = Math.max(1, Math.floor((perWeekYen||0)/100));
    const weeks = Math.ceil(remainCoins / per);
    return this.daysToPayday(today) + (weeks-1)*7;
  },
  /* 目標の見せ方（fix_list A1）。分け終えた後だけ使う
     reach：もう かえる ／ nights：14夜以内なら「あと◯かい ねたら」／ paydays：「1000えんの ひ あと◯かい」（10回まで・スタンプの列）
     dream：遠い目標は「おおきな ゆめ」として棒だけ ／ zero：ためるに入れていない ／ none：目標なし */
  goalView(saved, perWeekYen, goal = this.m.goal, today = ymd()){
    if(!goal) return {kind:'none'};
    const pct = Math.max(0, Math.min(100, saved/goal.price*100));
    const remainCoins = Math.ceil((goal.price - saved) / 100);
    if(remainCoins <= 0) return {kind:'reach', pct:100};
    const per = Math.floor((perWeekYen||0)/100);
    if(per <= 0) return {kind:'zero', pct};
    const weeks = Math.ceil(remainCoins / per), nights = this.nights(saved, perWeekYen, goal, today);
    if(nights <= 14) return {kind:'nights', n:nights, weeks, pct};
    if(weeks <= 10) return {kind:'paydays', n:weeks, pct};
    return {kind:'dream', weeks, pct};
  },
  flowers(){ return Math.min(14, Math.floor(this.m.wakeruEver / 100)); },
  /* 果樹園（ふやすの木）：お金を入れた時だけ育つ */
  treeStage(){ const f = this.m.boxes.fuyasu; return f<=0 ? 0 : f<500 ? 1 : f<1500 ? 2 : 3; },
  apples(){ return Math.min(6, this.m.interest.filter(i=>i.paidAt).length); },
  /* 親に知らせる物があるか（子どもの画面には数字を出さない） */
  needsParent(){ return this.unpaid().length > 0 || !!this.pending(); }
};
})();
