/* 声（今回は端末の読み上げ ja-JP で仮。本番は録音した人の声に差し替える） */
(function(){
const synth = window.speechSynthesis || null;
let voice = null;
function pick(){
  if(!synth) return;
  try {
    // 端末の中で読む声（localService）だけ。ネットに文を送る声（パソコンの Chrome の Google の声など）は使わない
    const vs = synth.getVoices().filter(v=>/^ja/i.test(v.lang) && v.localService === true);
    voice = vs.find(v=>/Kyoko|O-ren|Nanami/i.test(v.name)) || vs[0] || null;
  } catch(e){ voice = null; }
}
if(synth){ pick(); try { synth.addEventListener('voiceschanged', pick); } catch(e){} }

const V = window.V = {
  last: '',
  get on(){ try { return Store.state.settings.voice !== false; } catch(e){ return true; } },
  /* 表示用の記号を読まないように整える */
  clean(t){ return String(t||'').replace(/<br\s*\/?>/g,'、').replace(/<[^>]+>/g,'').replace(/[『』「」]/g,'').trim(); },
  say(t, opt={}){
    const txt = this.clean(t);
    if(!opt.noRepeat) this.last = txt;
    if(!this.on || !synth || !txt || !voice) return; // 端末の声が無い時は、声なし
    try {
      if(!opt.queue) synth.cancel();
      const u = new SpeechSynthesisUtterance(txt);
      u.lang = 'ja-JP'; u.rate = opt.rate || 0.95; u.pitch = 1.15;
      u.voice = voice;
      synth.speak(u);
    } catch(e){}
  },
  again(){ if(this.last) this.say(this.last); },
  stop(){ try { synth && synth.cancel(); } catch(e){} }
};
})();
