/* 録音：端末の中（IndexedDB）にだけ保存。判定・文字起こし・外への送信はしない */
(function(){
const DB = 'tanepiyo-rec', ST = 'rec';
let dbp = null;
function db(){
  if(dbp) return dbp;
  dbp = new Promise((res, rej)=>{
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(ST);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    } catch(e){ rej(e); }
  }).catch(()=>null);
  return dbp;
}
const mem = new Map(); // 保存できない端末では、この回の間だけ持つ
window.Rec = {
  can(){ return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder); },
  async put(id, blob){
    mem.set(id, blob);
    const d = await db(); if(!d) return false;
    return new Promise(res=>{ try { const t = d.transaction(ST,'readwrite'); t.objectStore(ST).put(blob, id); t.oncomplete=()=>res(true); t.onerror=()=>res(false); } catch(e){ res(false); } });
  },
  async get(id){
    if(mem.has(id)) return mem.get(id);
    const d = await db(); if(!d) return null;
    return new Promise(res=>{ try { const q = d.transaction(ST).objectStore(ST).get(id); q.onsuccess=()=>res(q.result||null); q.onerror=()=>res(null); } catch(e){ res(null); } });
  },
  async play(id){
    const b = await this.get(id); if(!b) return false;
    try { V.stop(); const u = URL.createObjectURL(b); const a = new Audio(u); a.onended = ()=>URL.revokeObjectURL(u); await a.play(); return true; } catch(e){ return false; }
  },
  /* 1つ消す（メモリと端末の中の両方）。親の画面の「声を消す」・読み込み後の掃除で使う */
  async del(id){
    mem.delete(id);
    const d = await db(); if(!d) return false;
    return new Promise(res=>{ try { const t = d.transaction(ST,'readwrite'); t.objectStore(ST).delete(id); t.oncomplete=()=>res(true); t.onerror=t.onabort=()=>res(false); } catch(e){ res(false); } });
  },
  async clear(){ mem.clear(); const d = await db(); if(!d) return; try { d.transaction(ST,'readwrite').objectStore(ST).clear(); } catch(e){} }
};
})();
