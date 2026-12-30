/* Balagh — app shell */
(function(){
const E=window.ENGINE, D=window.DATA;
const $=(s,r)=>(r||document).querySelector(s);
const app=$('#app'), bottom=$('#bottom'), overlay=$('#overlay'), toastEl=$('#toast');
const KEY='balagh.v1';
let P=load(), CASE=null, ST=null, TAB='evidence', SHEET=null, TICK=null;

/* ---------- storage ---------- */
function load(){
  try{const raw=localStorage.getItem(KEY);if(raw){const o=JSON.parse(raw);return Object.assign(def(),o,{settings:Object.assign(def().settings,o.settings||{})});}}catch(e){}
  return def();
}
function def(){return {v:1,solved:0,streak:0,lastDay:'',todaySeed:0,active:null,history:[],notes:{},fees:0,rep:50,sinceTurn:0,turnAt:0,settings:{sound:true,voice:true,voiceNote:''}};}
function save(){try{localStorage.setItem(KEY,JSON.stringify(P));}catch(e){}}
const todayKey=()=>{const d=new Date();return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate();};
const dayNum=()=>Math.floor(Date.now()/86400000);

/* ---------- sound ---------- */
let AC=null, room=null;
function ac(){if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)();}catch(e){}}if(AC&&AC.state==='suspended')AC.resume();return AC;}
function beep(freq,dur,type,vol,delay){
  if(!P.settings.sound)return; const c=ac(); if(!c)return;
  const t0=c.currentTime+(delay||0), o=c.createOscillator(), g=c.createGain();
  o.type=type||'sine'; o.frequency.setValueAtTime(freq,t0);
  g.gain.setValueAtTime(0,t0); g.gain.linearRampToValueAtTime(vol||.08,t0+.012);
  g.gain.exponentialRampToValueAtTime(.0001,t0+dur);
  o.connect(g).connect(c.destination); o.start(t0); o.stop(t0+dur+.02);
}
function noiseBurst(dur,vol,freq){
  if(!P.settings.sound)return; const c=ac(); if(!c)return;
  const n=c.createBufferSource(), b=c.createBuffer(1,Math.floor(c.sampleRate*dur),c.sampleRate), d=b.getChannelData(0);
  for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length);
  n.buffer=b; const f=c.createBiquadFilter(); f.type='bandpass'; f.frequency.value=freq||900; f.Q.value=.8;
  const g=c.createGain(); g.gain.value=vol||.06; n.connect(f).connect(g).connect(c.destination); n.start();
}
const SFX={
  tap(){beep(1180,.05,'triangle',.05);},
  pin(){noiseBurst(.05,.05,1400);beep(180,.12,'sine',.09);},
  open(){beep(320,.18,'sine',.06);beep(480,.2,'sine',.04,.04);},
  good(){beep(392,.22,'sine',.09);beep(523,.26,'sine',.08,.12);beep(659,.34,'sine',.07,.24);},
  bad(){beep(150,.3,'sine',.12);beep(110,.4,'sine',.1,.08);},
  sting(){beep(70,1.2,'sine',.1);noiseBurst(.6,.05,220);beep(300,.5,'sine',.04,.15);}
};
function roomTone(on){
  const c=ac(); if(!c)return;
  if(on&&!room&&P.settings.sound){
    const len=c.sampleRate*3, b=c.createBuffer(1,len,c.sampleRate), d=b.getChannelData(0); let last=0;
    for(let i=0;i<len;i++){const w=Math.random()*2-1;last=(last+.02*w)/1.02;d[i]=last*3.2;}
    room=c.createBufferSource(); room.buffer=b; room.loop=true;
    const f=c.createBiquadFilter(); f.type='lowpass'; f.frequency.value=320;
    const g=c.createGain(); g.gain.value=.05; room.connect(f).connect(g).connect(c.destination); room.start();
  } else if(!on&&room){try{room.stop();}catch(e){} room=null;}
}
function haptic(ms){try{if(navigator.vibrate)navigator.vibrate(ms||12);}catch(e){}}
function toast(msg){toastEl.textContent=msg;toastEl.classList.add('on');clearTimeout(toast._t);toast._t=setTimeout(()=>toastEl.classList.remove('on'),2200);}

/* ---------- voice ---------- */
let VOICES=[], VOICE=null, VOXWARN=false;
function scoreVoice(v){
  const l=(v.lang||'').toLowerCase(), n=(v.name||'').toLowerCase();
  let sc=0;
  if(/^ar[-_]eg/.test(l))sc+=100;
  else if(/^ar/.test(l))sc+=60;
  else return -1;
  if(/egypt|مصر/.test(n))sc+=20;
  if(/google/.test(n))sc+=8;
  if(v.localService)sc+=6;
  return sc;
}
function loadVoices(){
  VOICES=(window.speechSynthesis&&speechSynthesis.getVoices())||[];
  const scored=VOICES.map(v=>({v,sc:scoreVoice(v)})).filter(x=>x.sc>=0).sort((a,b)=>b.sc-a.sc);
  VOICE=scored.length?scored[0].v:null;
  VOXWARN=!VOICE;
  P.settings.voiceNote=VOICE
    ? (/^ar[-_]eg/i.test(VOICE.lang)?'الصوت: مصري ('+VOICE.name+')':'الصوت عربي بس مش مصري ('+VOICE.name+') — لو جهازك فيه صوت مصري هيتحول له لوحده')
    : 'مفيش صوت عربي على الجهاز. نزّل حزمة الصوت العربي من إعدادات الصوت في أندرويد (Google TTS) وهتلاقي الشهود بيتكلموا.';
  save();
}
if(window.speechSynthesis){speechSynthesis.onvoiceschanged=loadVoices;loadVoices();setTimeout(loadVoices,600);}
function voiceFor(charVoice,text){
  if(!VOICE)return null;
  const alt=VOICES.filter(v=>scoreVoice(v)>=0);
  if(alt.length<2)return VOICE;
  // pick by line length and character pitch so consecutive lines are not identical
  const i=(text?text.length:0)%alt.length;
  return alt[i];
}
function speak(text,voice){
  if(!P.settings.voice||!window.speechSynthesis)return;
  if(!VOICE){toast('مفيش صوت عربي على الجهاز — الكلام مكتوب قدامك');return;}
  try{
    speechSynthesis.cancel();
    const clean=String(text).replace(/[«»"]/g,'');
    const parts=clean.split(/(?<=[.!؟…])\s+/).filter(Boolean).slice(0,4);
    parts.forEach((part,idx)=>{
      const u=new SpeechSynthesisUtterance(part);
      u.voice=voiceFor(voice,part); u.lang=VOICE.lang;
      u.pitch=Math.max(.5,Math.min(1.6,(voice&&voice.pitch)||1)+(idx%2?0.02:-0.02));
      u.rate=Math.max(.7,Math.min(1.3,(voice&&voice.rate)||1));
      speechSynthesis.speak(u);
    });
  }catch(e){}
}
/* ---------- portraits ---------- */
function initial(name){const parts=String(name).trim().split(' ');return parts[0]?parts[0][0]:'؟';}
function portrait(p,size){
  return '';
}
function portraitOld(p,size){
  const skins=['#8d6a52','#a07a5d','#7a5a44','#b18a6a','#6d4f3c','#96705a'];
  const hairs=['#1b1512','#2a1e18','#3a2a20','#141210','#241a14'];
  const sk=skins[p.skin%6], hr=hairs[p.hair%5], bg='#1a2027';
  const y=p.age===0?4:p.age===1?8:12;
  return '<svg viewBox="4 16 92 84" xmlns="http://www.w3.org/2000/svg">'+
   '<defs><linearGradient id="g'+size+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#232b34"/><stop offset="1" stop-color="#141a20"/></linearGradient></defs>'+
   '<rect width="100" height="100" fill="url(#g'+size+')"/>'+
   '<circle cx="50" cy="118" r="52" fill="#0f1318"/>'+
   '<path d="M50 '+(38+y)+'c-13 0-21 10-21 24 0 14 9 24 21 24s21-10 21-24c0-14-8-24-21-24z" fill="'+sk+'"/>'+
   (p.hijab
     ? '<path d="M50 '+(30+y)+'c-19 0-29 14-29 30 0 12 3 20 5 24h48c2-4 5-12 5-24 0-16-10-30-29-30z" fill="#20262e"/><path d="M50 '+(40+y)+'c-9 0-15 7-15 16s6 16 15 16 15-7 15-16-6-16-15-16z" fill="'+sk+'"/>'
     : '<path d="M50 '+(28+y)+'c-16 0-24 10-24 20 0 4 1 7 2 9 2-9 9-14 22-14s20 5 22 14c1-2 2-5 2-9 0-10-8-20-24-20z" fill="'+hr+'"/>')+
   (p.beard&&!p.hijab?'<path d="M32 '+(62+y)+'c4 10 10 15 18 15s14-5 18-15c-5 4-11 6-18 6s-13-2-18-6z" fill="'+hr+'" opacity=".85"/>':'')+
   (p.glasses?'<g stroke="#d9d2c4" stroke-width="1.4" fill="none" opacity=".8"><circle cx="42" cy="'+(55+y)+'" r="6"/><circle cx="58" cy="'+(55+y)+'" r="6"/><path d="M48 '+(55+y)+'h4"/></g>':'')+
   '<circle cx="42" cy="'+(54+y)+'" r="1.5" fill="#0c0e11"/><circle cx="58" cy="'+(54+y)+'" r="1.5" fill="#0c0e11"/>'+
   '<path d="M34 '+(74+y)+'h32l6 26H28z" fill="#151a20"/>'+
   '</svg>';
}

/* ---------- router ---------- */
function go(screen){
  if(screen==='home'){renderHome();}
  else if(screen==='case'){renderCase();}
}

/* ---------- home ---------- */
const level=()=>Math.min(6,1+Math.floor(P.solved/2));
const feeOf=lv=>250+Math.max(1,Math.min(6,lv||1))*100;
const DEEP_BONUS=150;
function fmtDay(d){const m=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];return E.ar(d.getDate())+' '+m[d.getMonth()];}
function renderHome(){
  stopTick();
  const today=new Date();
  if(!P.todaySeed)P.todaySeed=todayKey();
  const dailySeed=P.todaySeed;
  const active=P.active&&!P.active.solved?P.active:null;
  const h=(P.history||[]).slice(-8).reverse();
  app.innerHTML=`
   <div class="top">
     <div class="brand"><b>بلاغ</b><i>CASE FILES</i></div>
     <div class="streak"><b>${E.ar(P.streak)}</b> يوم متتابع</div>
   </div>
   <div class="hero">
     <div class="kicker">قضية النهاردة — ${fmtDay(today)}</div>
     <h1>${active?CASE.title:(CASE&&CASE.seed===dailySeed?CASE.title:'الملف اللي مستنيك')}</h1>
     <div class="meta">
       <span>${active?CASE.place:(CASE&&CASE.seed===dailySeed?CASE.place:'قضية جديدة')}</span>
       <span>مستوى ${E.ar(level())}</span>
       <span>${E.ar(P.solved)} قضية اتحلّت</span>
     </div>
     <div class="ledger"><span>أتعابك <b>${E.ar(P.fees||0)} ج</b></span><span>سمعتك <b>${E.ar(P.rep)}</b></span></div>
     ${active?`<button class="btn btn-primary" data-a="resume">كمّل القضية المفتوحة</button>`
              :`<button class="btn btn-primary" data-a="daily">افتح الملف</button>`}
     <div class="row" style="flex-direction:column">
       <button class="btn btn-ghost" data-a="new">قضية جديدة دلوقتي</button>
       <button class="btn btn-ghost" data-a="tut">علّمني اللعبة من الأول</button>
     </div>
     <div class="small" style="margin-top:12px">قضية النهاردة بتتغير كل يوم. اللي بتفتحه بنفسك بيتحسب في ملفك برضه.</div>
   </div>
   ${(P.cold&&P.cold.length)?`<div class="section-t">ملفات رجعت</div>
     <div class="list">${P.cold.map((c,i)=>{
        const due=dayNum()>=c.returnAt, left=Math.max(0,c.returnAt-dayNum());
        return `<div class="item"><span class="n"></span><span class="t">${c.title}<div class="s">${c.place} · ${c.missed} مشي وساب القضية مفتوحة</div></span>
          ${due?`<button class="icon-btn" data-cold="${i}">افتحها</button>`:`<span class="badge lock">بعد ${E.ar(left)} يوم</span>`}</div>`;}).join('')}</div>`:''}
   ${P.tutorialDone?'':`<div class="row" style="margin:14px 20px 0"><button class="btn btn-ghost" data-a="tut">لسه ماشفتش الشرح — علّمني اللعبة من الأول</button></div>`}
   ${roster().filter(p=>p.stance).length?`<div class="section-t">الناس اللي عرفتهم</div>
     <div class="list">${roster().filter(p=>p.stance).slice(-5).reverse().map(p=>`<div class="item">
        <span class="n">${p.name.split(' ')[0][0]}</span>
        <span class="t">${p.name}<div class="s">${p.role}</div></span>
        <span class="badge ${p.stance==='wronged'?'':'ok'}">${p.stance==='wronged'?'زعلان منك':'ممتن لك'}</span></div>`).join('')}</div>`:''}
   <div class="section-t">ملفك</div>
   <div class="list">
     ${h.length?h.map((c,i)=>`<div class="item"><span class="n">#${E.ar(c.no||i+1)}</span>
        <span class="t">${c.title}<div class="s">${c.place} · ${c.day}</div></span>
        <span class="badge ${c.solved?'ok':'lock'}">${c.solved?(c.deep?'اتحلّت بالكامل':'اتحلّت نص'):c.refused?'رفضتها':'مفتوحة'}</span></div>`).join('')
      :`<div class="ghost-note">لسه مفيش ملفات. أول قضية بتبدأ من فوق.</div>`}
   </div>
   <div class="section-t">إعدادات سريعة</div>
   <div class="list">
     <div class="item"><span class="t">صوت المكان والمؤثرات</span><button class="icon-btn ${P.settings.sound?'on':''}" data-a="snd">${P.settings.sound?'شغال':'مقفول'}</button></div>
     <div class="item"><span class="t">الشهود بيتكلموا بصوت</span><button class="icon-btn ${P.settings.voice?'on':''}" data-a="vox">${P.settings.voice?'شغال':'مقفول'}</button></div>
     <div class="item"><span class="t">التوتوريال<div class="s">قضية تعليمية خطوة بخطوة</div></span><button class="icon-btn" data-a="tut">ابدأ من الأول</button></div>
   </div>
   <div class="small" style="margin:12px 2px 0">${P.settings.voiceNote||'الصوت بيتظبط حسب اللي على جهازك.'}</div>
  `;
  bottom.classList.add('hidden'); bottom.innerHTML=''; bottom.onclick=null;
  wireHome();
}
function wireHome(){
  app.onclick=e=>{
    const b=e.target.closest('[data-a]'); if(!b)return;
    const a=b.dataset.a; haptic(10);
    if(a==='daily'){ac();SFX.open();startCase(P.todaySeed||todayKey(),{daily:true});}
    if(a==='new'){ac();SFX.tap();askNew();}
    if(a==='tut'){ac();SFX.open();P.active=null;save();startCase(9,{tutorial:true});}
    if(a==='resume'){resumeCase();}
    const cl=b.dataset.cold;
    if(cl!==undefined&&cl!==''){const c=P.cold[+cl];if(c){ac();SFX.open();startCase(c.seed,{level:Math.min(6,c.level+1),cold:true});}}
    if(a==='snd'){P.settings.sound=!P.settings.sound;save();if(P.settings.sound){ac();roomTone(true);}else roomTone(false);renderHome();}
    if(a==='vox'){P.settings.voice=!P.settings.voice;save();renderHome();}
  };
}
function askNew(){
  if(P.active&&!P.active.solved){
    overlay.innerHTML=`<div class="sheet"><div class="box">
      <h3>في قضية مفتوحة</h3>
      <p class="small">لو فتحت قضية جديدة، القضية اللي فاتحة دي بتتقفل ومش هترجع. عايز تكمّلها الأول؟</p>
      <div class="row"><button class="btn btn-primary" data-s="resume">كمّلها</button></div>
      <div class="row"><button class="btn btn-ghost" data-s="new">افتح جديدة واقفل دي</button></div>
      <div class="row"><button class="btn btn-ghost" data-s="cancel">خلاص، مش دلوقتي</button></div>
    </div></div>`;
    overlay.onclick=e=>{const b=e.target.closest('[data-s]');if(!b)return;
      if(b.dataset.s==='resume'){overlay.innerHTML='';resumeCase();}
      if(b.dataset.s==='new'){overlay.innerHTML='';P.active=null;save();startCase(Math.floor(Math.random()*1e9),{});}
      if(b.dataset.s==='cancel'){overlay.innerHTML='';}
    };
    return;
  }
  startCase(Math.floor(Math.random()*1e9),{});
}
function startCase(seed,opts){
  const lvl=opts.level||level();
  const rec=recallPick();
  CASE=E.buildCase(seed,lvl,rec);
  ST={seed,level:lvl,recall:rec,startedAt:Date.now(),pinned:[],notes:'',state:Object.assign(E.newState(),{seed:seed}),solved:false,answer:null,unlocked:[],daily:!!opts.daily,gone:[],tutorial:!!opts.tutorial,step:0};
  CASE.cast.forEach(c=>{if(c.startHostility)ST.state.hostility[c.id]=c.startHostility;});
  P.active=ST; save();
  TAB='evidence'; go('case'); SFX.sting();
}
function resumeCase(){
  const a=P.active; if(!a)return;
  CASE=E.buildCase(a.seed,a.level,a.recall||null);
  ST=a; if(!ST.state)ST.state=E.newState();
  if(!ST.state.seed||ST.state.seed!==CASE.seed){ST.state=Object.assign(E.newState(),{seed:CASE.seed});ST.pinned=[];ST.unlocked=[];ST.gone=[];}
  if(!ST.unlocked)ST.unlocked=[]; if(!ST.gone)ST.gone=[];
  const spent=(Date.now()-ST.startedAt)/1000;
  if(spent>CASE.clockSec*0.9){ST.startedAt=Date.now()-Math.round(CASE.clockSec*0.35)*1000;}
  TAB='evidence'; go('case');
}
function stopTick(){if(TICK){clearInterval(TICK);TICK=null;}}

/* ---------- people who remember ---------- */
function roster(){P.people=P.people||[];return P.people;}
function recallPick(){
  const rp=roster().filter(p=>p.stance==='wronged'||p.stance==='helped');
  if(rp.length<1)return null;
  const sorted=rp.slice().sort((a,b)=>(b.n||0)-(a.n||0)+ (Math.random()<.5?1:-1));
  const picked=sorted.slice(0,2).map(p=>({name:p.name,g:p.g,role:p.role,reg:p.reg,stance:p.stance}));
  /* نادرًا (مرة كل ٦–٨ قضايا): اللي عرفته من ملف قديم هو اللي رتّب الحكاية */
  P.sinceTurn=(P.sinceTurn||0)+1;
  if(!P.turnAt)P.turnAt=6+Math.floor(Math.random()*3);
  if(P.sinceTurn>=P.turnAt){
    const w=picked.find(p=>p.stance==='wronged');
    if(w){w.turn=true;P.sinceTurn=0;P.turnAt=6+Math.floor(Math.random()*3);save();}
  }
  return picked;
}
function remember(name,g,role,reg,stance){
  const rp=roster();
  const hit=rp.find(p=>p.name===name);
  if(hit){hit.stance=stance;hit.n=(hit.n||0)+1;hit.day=Date.now();hit.role=role||hit.role;}
  else rp.push({name,g,role,reg,stance,n:1,day:Date.now()});
  if(rp.length>24)rp.splice(0,rp.length-24);
  save();
}

/* ---------- coach & next action ---------- */
function asked(){return ST.state.log.filter(x=>!x.me).length;}
function tutSteps(){
  const c=CASE.cast.find(x=>x.id===CASE.culprit);
  const askedOf=id=>ST.state.log.filter(x=>x.charId===id&&!x.me).length;
  return [
    {done:()=>ST.pinned.length>0||asked()>0,
     t:'ده ملف القضية. اقرا البلاغ الأول: إيه اللي ضاع، والساعة كام. الحل مش هنا — الحل في الورق اللي تحت.',
     why:'البلاغ بيقول الحادثة حصلت إمتى، وكل كلام بعد كده هتقيسه بالساعة دي.',
     b:'فهمت، وريني الأدلة', go:()=>{TAB='evidence';renderCase();}},
    {done:()=>ST.pinned.length>0,
     t:'دي الأدلة. واحدة منهم بتحط حد في المكان في نفس الدقيقة. اضغط «ثبّت» على اللي بتحس إنها بتقفل حاجة.',
     why:'الدليل اللي بيثبت إن حد كان جوه المكان وقت الحادثة هو اللي بيقفل القضية، مش الإحساس.',
     b:'روح للأدلة', go:()=>{TAB='evidence';renderCase();}},
    {done:()=>asked()>0,
     t:'دلوقتي اسأل. افتح «المشتبهين»، اختار واحد، واسأله سؤال محدد: «فين كنت الساعة دي؟»',
     why:'الورق بيقول الحاجة، والكلام بيقول مين. الاتنين لازم يتقابلوا.',
     b:'افتح المشتبهين', go:()=>{TAB='people';renderCase();}},
    {done:()=>askedOf(CASE.culprit)>=2,
     t:'اسأل '+c.name.split(' ')[0]+' نفس السؤال تاني. لو روايته اتغيرت، يبقى لقيته.',
     why:'البريء روايته ثابتة وفي ورقة بتسندها. اللي عمل الحاجة بيعدّل كلامه لما يتضغط.',
     b:'اسأله تاني', go:()=>{ST.talk=CASE.culprit;TAB='talk';renderCase();}},
    {done:()=>!!ST.solved||!!ST.layer2,
     t:'خلاص، إنت عارف مين. اضغط «اتهم حد» واختار '+c.name+'.',
     why:'الإدانة آخر خطوة، وبعدها بتشوف السلسلة كلها.',
     b:'اتهمه', go:()=>{ACCUSE={pick:null};TAB='accuse';renderCase();}},
    {done:()=>ST.deep===true||!!(ST.layer2&&ST.layer2.done),
     t:'الملف مش مقفول. اللي مسكته عمل الحاجة، بس في حد وراه. افتح «الطبقة التانية»، اقرا الورق الجديد، واتهم اللي رتّب الحكاية.',
     why:'القضية بتتقفل بالكامل لما تمسك الاتنين: اللي مدّ إيده، واللي رتّب من وراه.',
     b:'افتح الطبقة التانية', go:()=>{TAB='layer2';ACCUSE={pick:null};renderCase();}}
  ];
}
function coachStep(){
  if(!ST.tutorial)return null;
  const steps=tutSteps();
  const idx=steps.findIndex(s=>!s.done());
  if(idx<0)return {done:true,n:steps.length,total:steps.length,
    t:'خلصت الدرس. من هنا القضايا بتبدأ من غير ما حد يمسك بإيدك.',
    why:'نفس الخطوات الستة في كل ملف — الورق، الدليل، الكلام، الإدانة، والطبقة اللي تحت.',
    b:'قضية جديدة', go:()=>{P.tutorialDone=1;save();startCase(Math.floor(Math.random()*1e9),{});}};
  const s=steps[idx];
  return Object.assign({},s,{n:idx+1,total:steps.length});
}
function refreshBottom(){
  const na=nextAction();
  const b=$('[data-a="next"]',bottom); if(b)b.textContent=na.label;
}
function nextAction(){
  if(TAB==='accuse')return {label:'رجوع للأدلة',run:()=>{ACCUSE=null;TAB='evidence';renderCase();}};
  if(asked()===0)return {label:'ابدأ الاستجواب',run:()=>{ST.talk=(ST.talk||CASE.cast[0].id);TAB='talk';renderCase();}};
  if(!ST.pinned.length)return {label:'ثبّت دليل',run:()=>{TAB='evidence';renderCase();}};
  return {label:'اتهم حد',run:()=>{ACCUSE={pick:null};TAB='accuse';renderCase();}};
}

/* ---------- case screen ---------- */
function renderCase(){
  if(CASE&&ST&&CASE.seed!==ST.seed){CASE=E.buildCase(ST.seed,ST.level);}
  const now=Date.now(), left=Math.max(0,Math.round(CASE.clockSec-(now-ST.startedAt)/1000));
  const mm=String(Math.floor(left/60)).padStart(2,'0'), ss=String(left%60).padStart(2,'0');
  const cls=left===0?'dead':left<180?'warn':'';
  const t=fmtClock(left);
  app.innerHTML=`
   <div class="case-head">
     <div class="line1">
       <span class="case-no">ملف #${E.ar(String(CASE.seed).slice(-4))} · ${CASE.daily?'قضية النهاردة':CASE.tutorial?'قضية تعليمية':'قضية مفتوحة'}</span>
       <button class="icon-btn" data-a="home">← الملفات</button>
     </div>
     <div class="letterhead">مكتب تحقيق خاص · قسم الحوادث · ${CASE.area}</div>
     <h2>${CASE.title}</h2>
     <div class="case-stamp">سرّي — للاستخدام الداخلي</div>
     ${CASE.cast.some(c=>c.stance)?`<div class="case-note">من اللي في المكان ده واحد يعرفك من قضية قديمة.</div>`:''}
     <div class="case-sub"><span>${CASE.place} — ${CASE.area}</span><span>${CASE.timeLabel}</span><span>${E.ar(CASE.cast.length)} مشتبه</span></div>
     ${ST.cold?`<div class="verdict bad" style="margin:12px 0 0"><b>القضية رجعت</b>الفاعل مشي المرة اللي فاتت، وحصلت حاجة تانية في نفس المكان. الملف ده مفتوح تاني، والمشتبهين اتغيروا.</div>`:''}
     <div class="brief">${CASE.brief}</div>
     <div class="ledger"><span>أتعاب الملف <b>${E.ar(feeOf(CASE.level))} ج</b></span><span>سمعتك <b>${E.ar(P.rep)}</b></span></div>
     <div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px">
       <div class="clock ${cls}" id="clock">${t}</div>
       <div style="display:flex;gap:8px"><button class="icon-btn" data-a="listen-brief">اسمع القضية</button>
       <button class="icon-btn" data-a="refuse">ارفض الملف</button></div>
     </div>
   </div>
   ${(function(){const c=coachStep();return c?`<div class="coach">
      <div class="cl">توجيه ${E.ar(Math.min(c.n,c.total))} من ${E.ar(c.total)}${c.done?' — خلص':''}</div>
      <div class="ct">${c.t}</div>
      <div class="cw">ليه: ${c.why}</div>
      <button class="btn btn-primary btn-sm" data-a="coachgo">${c.b}</button></div>`:'';})()}
   <div class="tabs">
     ${[['evidence','الأدلة'],['people','المشتبهين'],['talk','الاستجواب'],['pairs','التناقض'],['board','الدفتر']].map(([id,lb])=>{
        const n=id==='talk'?ST.state.log.filter(x=>!x.me).length:0;
        return `<button class="tab ${TAB===id?'on':''}" data-tab="${id}">${lb}${n?`<span class="dot"></span>`:''}</button>`;}).join('')}
   </div>
   <div class="body-pad" id="tabbody"></div>
  `;
  renderTab();
  setTimeout(()=>{const ch=$('#chat');if(ch)ch.scrollIntoView({block:'end'});},60);
  bottom.classList.remove('hidden');
  const na=nextAction();
  bottom.innerHTML=`<div class="inner">
     <button class="btn commit" data-a="next">${na.label}</button>
     <button class="icon-btn" data-a="help">؟</button>
   </div>`;
  wireCase();
  startTick();
}
function fmtClock(s){return E.ar(String(Math.floor(s/60)).padStart(2,'0'))+':'+E.ar(String(s%60).padStart(2,'0'));}
function startTick(){
  stopTick();
  TICK=setInterval(()=>{
    const left=Math.max(0,Math.round(CASE.clockSec-(Date.now()-ST.startedAt)/1000));
    const el=$('#clock');
    if(el){el.textContent=''+fmtClock(left);el.className='clock '+(left===0?'dead':left<180?'warn':'');}
    let changed=false;
    CASE.evidence.forEach(e=>{
      if(e.critical||!e.decaySec)return;
      const r=e.decaySec-(Date.now()-ST.startedAt)/1000;
      if(r<=0&&!ST.gone.includes(e.id)){ST.gone.push(e.id);changed=true;}
    });
    if(changed){save();if(TAB==='evidence')renderTab();}
  },1000);
}
let ACCUSE=null;
let LASTTAB=null;
function renderTab(){
  const body=$('#tabbody'); if(!body)return;
  if(LASTTAB!==TAB){body.classList.remove('fade');void body.offsetWidth;body.classList.add('fade');LASTTAB=TAB;}
  if(TAB==='evidence')body.innerHTML=tabEvidence();
  if(TAB==='people')body.innerHTML=tabPeople();
  if(TAB==='talk')body.innerHTML=tabTalk();
  if(TAB==='pairs')body.innerHTML=tabPairs();
  if(TAB==='board')body.innerHTML=tabBoard();
  if(TAB==='accuse')body.innerHTML=tabAccuse();
  if(TAB==='layer2')body.innerHTML=tabLayer2();
}
function evVisible(e){return !e.via||ST.unlocked.includes(e.id);}
function tabEvidence(){
  const items=CASE.evidence.filter(evVisible);
  const locked=CASE.evidence.filter(e=>!evVisible(e)).length;
  return items.map(e=>{
    const gone=ST.gone.includes(e.id), pin=ST.pinned.includes(e.id);
    const left=e.critical||!e.decaySec?null:Math.max(0,Math.round(e.decaySec-(Date.now()-ST.startedAt)/1000));
    if(gone)return `<div class="ev locked"><div class="ev-top"><span class="ev-kind">فات الوقت</span><span class="ev-title">${e.title}</span></div>
      <p style="color:var(--mute)">الشاهد مشي والكلام ده مابقاش ينفع.</p></div>`;
    return `<div class="ev ${pin?'pinned':''}">
      <div class="ev-top"><span class="ev-kind">${e.kind==='record'?'سجل':e.kind==='trace'?'أثر':e.kind==='absence'?'نقص':'شهادة'}</span><span class="ev-title">${e.title}</span></div>
      <p>${e.text}</p>
      <div class="ev-foot">
        <button class="icon-btn ${pin?'on':''}" data-pin="${e.id}">${pin?'مثبت':'ثبّت'}</button>
        <div style="display:flex;gap:8px;align-items:center">
          ${left!==null?`<span class="ev-timer ${left<60?'warn':''}">${fmtClock(left)}</span>`:''}
          <button class="icon-btn" data-say="${e.id}">اسمع</button>
        </div>
      </div>
    </div>`;
  }).join('')+''+(locked?`<div class="ghost-note">فيه ${E.ar(locked)} حاجة لسه ماوصلناش. الكلام في الاستجواب بيفتح حاجات مش مكتوبة في الورق.</div>`:'');
}
function moodBar(h){let s='';for(let i=0;i<5;i++)s+=`<i class="${i<Math.min(5,Math.round(h/1.2))?'on':''}"></i>`;return `<div class="mood">${s}</div>`;}
function tabPeople(){
  return CASE.cast.map(s=>{
    const h=ST.state.hostility[s.id]||0;
    const asked=ST.state.log.filter(x=>x.charId===s.id&&!x.me).length;
    return `<div class="who ${h>=3?'hostile':''}">
      <div class="por"><span>${initial(s.name)}</span></div>
      <div class="info">
        <div class="nm">${s.name}</div>
        <div class="rl">${s.role} · ${s.register}</div>
        ${s.stance?`<div class="hist ${s.stance}">${s.stance==='wronged'?'فاكرك — لسه زعلان منك':'فاكر إنك وقفت معاه'}</div>`:''}
        ${moodBar(h)}
      </div>
      <button class="icon-btn" data-flash="${s.id}">مشهد</button>
      <button class="icon-btn" data-talk="${s.id}">اسأله ←</button>
    </div>`;
  }).join('')+`<div class="ghost-note">كل واحد فيهم عنده حاجة بيخبيها. مش كل حاجة مخبية هي الجريمة.</div>`;
}
function tabTalk(){
  const id=ST.talk||CASE.cast[0].id, s=CASE.cast.find(x=>x.id===id);
  const log=ST.state.log.filter(x=>x.charId===id);
  const shifted=log.some(x=>x.shift);
  return `
   <div class="chips">
     ${CASE.cast.map(c=>`<button class="chip ${c.id===id?'on':''}" data-talk="${c.id}">${c.name.split(' ')[0]}</button>`).join('')}
   </div>
   <div style="display:flex;justify-content:flex-end;margin-bottom:8px"><button class="icon-btn" data-flash="${id}">إعادة المشهد</button></div>
   <div class="chat" id="chat">
     ${log.length?log.map(x=>x.me
        ?`<div class="bub me">${x.text}</div>`
        :`<div class="bub them"><span class="who-s">${(CASE.cast.find(y=>y.id===x.charId)||s).name}</span>${x.text}
           ${x.shift?`<div class="shift">الرواية اتغيرت</div>`:''}
           <div class="act"><button data-sayt="${x.i}">اسمع تاني</button></div></div>`).join('')
       :`<div class="ghost-note">${s.name} مستني. اسأله بأي طريقة تحب — بالكلام العادي، أو اضغط عليه.</div>`}
     ${shifted?`<div class="ev" style="margin-top:6px"><div class="ev-top"><span class="ev-kind">مقارنة</span><span class="ev-title">الرواية الأولانية</span></div>
        <p>${(log.find(x=>!x.me&&x.topic==='alibi')||{}).text||''}</p></div>`:''}
   </div>
   <div class="composer">
     <div class="chips">
       ${['فين كنت الساعة دي؟','مين تشك فيه؟'].map(q=>`<button class="chip" data-q="${q}">${q}</button>`).join('')}
     </div>
     <div class="ask">
       <input id="q" placeholder="اكتب سؤالك لـ${s.name.split(' ')[0]}…" autocomplete="off">
       <button data-a="send">ابعت</button>
     </div>
   </div>`;
}
function tabAccuse(){
  const pick=ACCUSE&&ACCUSE.pick;
  return `<div class="ev" style="border-color:rgba(201,162,39,.35);background:rgba(201,162,39,.06)">
      <div class="ev-top"><span class="ev-kind" style="color:var(--gold)">القرار النهائي</span><span class="ev-title">مين الفاعل؟</span></div>
      <p>لو غلطت هقولك إيه اللي ضيّعك، وهتشوف الحقيقة كلها. والقضية هترجعلك بعد أسبوع.</p>
    </div>
    ${CASE.cast.map(s=>`<button class="who ${pick===s.id?'sel':''}" data-acc="${s.id}" style="width:100%;text-align:right;${pick===s.id?'border-color:rgba(201,162,39,.6);background:rgba(201,162,39,.1)':''}">
        <div class="por"><span>${initial(s.name)}</span></div>
        <div class="info"><div class="nm">${s.name}</div><div class="rl">${s.role}</div></div>
        <span class="badge ${pick===s.id?'ok':''}">${pick===s.id?'مختار':'اختار'}</span>
      </button>`).join('')}
    <div class="row" style="margin-top:14px"><button class="btn btn-primary" data-a="confirm" style="${pick?'':'opacity:.5'}">اتهمه</button></div>
    <div class="row"><button class="btn btn-ghost" data-a="cancelacc">رجوع للأدلة</button></div>`;
}
function tabLayer2(){
  const L=CASE.layer2, pick=ACCUSE&&ACCUSE.pick;
  const cands=CASE.cast.filter(c=>L.candidates.indexOf(c.id)>=0);
  return `<div class="ev" style="border-color:var(--stamp);background:rgba(156,58,44,.06)">
      <div class="ev-top"><span class="ev-kind">الطبقة التانية</span><span class="ev-title">${L.question}</span></div>
      <p>${L.lead}</p></div>
    <div class="section-t">ورق جديد دخل الملف</div>
    ${L.evidence.map(e=>`<div class="ev"><div class="ev-top"><span class="ev-kind">ورق</span><span class="ev-title">${e.title}</span></div><p>${e.text}</p></div>`).join('')}
    <div class="section-t">مين اللي وراه؟</div>
    ${cands.map(c=>`<button class="who ${pick===c.id?'sel':''}" data-acc="${c.id}" style="width:100%;${pick===c.id?'border-color:var(--stamp);background:rgba(156,58,44,.07)':''}">
        <div class="por"><span>${initial(c.name)}</span></div>
        <div class="info"><div class="nm">${c.name}</div><div class="rl">${c.role} · ${c.register}</div></div>
        <span class="badge ${pick===c.id?'ok':''}">${pick===c.id?'مختار':'اختار'}</span></button>`).join('')}
    <div class="row" style="margin-top:14px"><button class="btn btn-primary" data-a="confirm2" style="${pick?'':'opacity:.5'}">اتهمه</button></div>`;
}
function tabPairs(){
  const stmts=ST.state.log.filter(x=>!x.me&&x.topic==='alibi');
  const docs=CASE.evidence.filter(evVisible);
  const sel=ST.pair||{}, last=ST.pairResult;
  const nm=id=>(CASE.cast.find(c=>c.id===id)||{name:''}).name.split(' ')[0];
  return `
   <div class="ghost-note">اختار جملة من اللي اتقالت في الاستجواب، وورقة من الملف، وشوف: الاتنين متوافقين ولا متناقضين.</div>
   <div class="section-t">اللي اتقال</div>
   <div class="chips wrap">${stmts.length?stmts.map((x,i)=>`<button class="chip ${sel.s===i?'on':''}" data-st="${i}">${nm(x.charId)}: ${x.text.slice(0,30)}…</button>`).join(''):'<div class="ghost-note">لسه محدش اتسأل عن الوقت. اسأل الأول.</div>'}</div>
   <div class="section-t">الورق</div>
   <div class="chips wrap">${docs.map(e=>`<button class="chip ${sel.e===e.id?'on':''}" data-se="${e.id}">${e.title}</button>`).join('')}</div>
   <div class="row"><button class="btn btn-primary" data-a="cmp" style="${(sel.s!==undefined&&sel.e)?'':'opacity:.45'}">قارن</button></div>
   ${last?`<div class="ev" style="margin-top:14px">
      <div class="ev-top"><span class="ev-kind">${last.verdict==='contradiction'?'تناقض':last.verdict==='consistent'?'متوافق':'مفيش مقارنة'}</span><span class="ev-title">النتيجة</span></div>
      <p>${last.text}</p>
      ${last.verdict==='contradiction'?`<div class="ev-foot"><button class="icon-btn" data-a="confront">واجهه بكده</button></div>`:''}
    </div>`:''}`;
}
function tabBoard(){
  const pins=ST.pinned.map(id=>CASE.evidence.find(e=>e.id===id)).filter(Boolean);
  return `
   <div class="section-t">الحاجات اللي ثبّتها</div>
   <div class="pinlist">
     ${pins.length?pins.map(e=>`<div class="pin">${e.text}</div>`).join(''):`<div class="ghost-note">لسه مفيش حاجة مثبتة. اضغط على أي دليل عشان يفضل قصادك.</div>`}
   </div>
   <div class="section-t">دفترك</div>
   <textarea class="note" id="note" placeholder="اكتب هنا اللي لاحظته: تناقض، وقت، حاجة ناقصة…">${ST.notes||''}</textarea>
   <div class="section-t">المشتبهين</div>
   ${CASE.cast.map(s=>{
      const related=CASE.evidence.filter(e=>e.about===s.id&&ST.pinned.includes(e.id)).length;
      return `<div class="item"><span class="n">${s.name.split(' ')[0]}</span><span class="t">${s.role}<div class="s">${related?E.ar(related)+' دليل مثبت ضده':'مفيش دليل مثبت'}</div></span></div>`;
    }).join('')}
  `;
}


/* ---------- partner: عم فؤاد ---------- */
function partnerLines(){
  if(CASE._pl)return CASE._pl;
  const r=(n)=>{const x=Math.sin(CASE.seed*12.9898+n*78.233)*43758.5453;return x-Math.floor(x);};
  const inn=CASE.cast.filter(x=>x.id!==CASE.culprit);
  const scape=inn[Math.floor(r(1)*inn.length)];
  const c=CASE.cast.find(x=>x.id===CASE.culprit);
  const lines={
    intro:'أنا فؤاد. قعدت تلاتين سنة في القسم، ودلوقتي بساعدك. مش هحلّها لك، بس هقولك أنا شايف إيه.',
    onStart:['اقرا الورق الأول. اللي بيحكي كتير بيسيب تفاصيل.','بلاش تتسرع. الحرامي دايماً عنده حكاية جاهزة.','خد بالك من الوقت. الساعة هي اللي بتفضح الناس.'],
    wrong:[scape.name+'؟ أنا حاسس '+(scape.g==='f'?'إنها هي':'إنه هو')+'. '+(scape.g==='f'?'عندها':'عنده')+' حاجة مش مريحاني.','أنا شاكك في '+scape.name+'. شوف '+(scape.g==='f'?'كلامها':'كلامه')+' تاني.'],
    right:['اللي عنده سجل بيحطه في المكان، ده اللي بيوقع.','دور على اللي كلامه مش متساند بحاجة ملموسة.'],
    press:['اضغطه. اللي بيكدب بيتلخبط لما تسأله نفس السؤال مرتين.','ماتزعّلهوش أوي، الراجل هيسكت ومش هتقدر تطلّع منه حاجة.'],
    pin:['ثبّت ده. الورق اللي مثبت مش بيتنسي.','حلو. حط ده جنب الباقي وشوف الصورة.']
  };
  CASE._pl={lines,scape,c};
  return CASE._pl;
}
function partnerSays(kind){
  const pl=partnerLines(); const arr=pl.lines[kind]||pl.lines.onStart;
  const i=Math.floor(Math.random()*arr.length);
  return {name:'عم فؤاد', text:arr[i], voice:{pitch:.78,rate:.94}};
}
function helpSheet(){
  overlay.innerHTML=`<div class="sheet"><div class="box">
    <h3>محتاج إيه؟</h3>
    <div class="pick">
      <button data-h="hint">إيه الخطوة الجاية؟</button>
      <button data-h="partner">رأي عم فؤاد</button>
      <button data-h="flash">إعادة تمثيل المشهد</button>
      <button data-h="voice">الصوت المستخدم</button>
    </div>
    <div class="row"><button class="btn btn-ghost" data-h="close">اقفل</button></div>
  </div></div>`;
  overlay.onclick=e=>{const b=e.target.closest('[data-h]');if(!b)return;
    const h=b.dataset.h; overlay.innerHTML='';
    if(h==='hint')hint();
    if(h==='partner')partnerPanel();
    if(h==='flash')openFlash(ST.talk||CASE.cast[0].id);
    if(h==='voice')toast(P.settings.voiceNote||'الصوت الافتراضي');
  };
}
function partnerPanel(){
  const pl=partnerLines();
  const pin=ST.pinned.length, asked=ST.state.log.filter(x=>!x.me).length;
  const tips=[];
  tips.push(pl.lines.intro);
  tips.push(pin?'ثبتت '+E.ar(pin)+' حاجة. كويس.':'لسه مفيش حاجة مثبتة. الورق اللي مش مثبت بيتنسي.');
  tips.push(asked>3?pl.lines.press[0]:pl.lines.onStart[1]);
  tips.push(pl.lines.wrong[0]);
  overlay.innerHTML=`<div class="sheet"><div class="box">
    <h3>عم فؤاد</h3><p class="small">شريكك في كل قضية. رأيه مش حكم — ساعات بيغلط.</p>
    <div class="pinlist" style="margin-top:14px">
      ${tips.map(t=>`<div class="pin">${t}</div>`).join('')}
    </div>
    <div class="row"><button class="btn btn-ghost" data-pc="1">تمام يا فؤاد</button></div>
  </div></div>`;
  overlay.onclick=e=>{if(e.target.closest('[data-pc]')||e.target===overlay)overlay.innerHTML='';};
}

/* ---------- wiring ---------- */
function wireCase(){
  const handler=e=>{
    const t=e.target.closest('[data-tab]'); if(t){haptic(8);SFX.tap();TAB=t.dataset.tab;renderCase();return;}
    const p=e.target.closest('[data-pin]');
    if(p){const id=p.dataset.pin;const i=ST.pinned.indexOf(id);
      if(i>=0)ST.pinned.splice(i,1);else ST.pinned.push(id);
      haptic(14);SFX.pin();save();renderTab();refreshBottom();return;}
    const sy=e.target.closest('[data-say]');
    if(sy){const ev=CASE.evidence.find(x=>x.id===sy.dataset.say);if(ev)speak(ev.title+'. '+ev.text,{pitch:.95,rate:.98});return;}
    const st=e.target.closest('[data-sayt]');
    if(st){const x=ST.state.log[+st.dataset.sayt];if(x)speak(x.text,voiceOf(x.charId));return;}
    const ac=e.target.closest('[data-acc]');
    if(ac){ACCUSE={pick:ac.dataset.acc};haptic(10);SFX.tap();renderTab();return;}
    const fl=e.target.closest('[data-flash]');
    if(fl){haptic(10);SFX.open();openFlash(fl.dataset.flash);return;}
    const tk=e.target.closest('[data-talk]');
    if(tk){haptic(8);SFX.tap();ST.talk=tk.dataset.talk;TAB='talk';renderCase();setTimeout(()=>{const q=$('#q');if(q)q.focus();},80);return;}
    const stx=e.target.closest('[data-st]');
    if(stx){ST.pair=Object.assign({},ST.pair,{s:+stx.dataset.st});save();renderTab();return;}
    const sex=e.target.closest('[data-se]');
    if(sex){ST.pair=Object.assign({},ST.pair,{e:sex.dataset.se});save();renderTab();return;}
    const q=e.target.closest('[data-q]');
    if(q){sendQ(q.dataset.q);return;}
    const b=e.target.closest('[data-a]'); if(!b)return;
    const a=b.dataset.a; haptic(10);
    if(a==='home'){save();go('home');}
    if(a==='listen-brief'){speak(CASE.brief,{pitch:.92,rate:.97});}
    if(a==='refuse'){askRefuse();return;}
    if(a==='send'){const inp=$('#q');if(inp&&inp.value.trim())sendQ(inp.value.trim());}
    if(a==='accuse'){ACCUSE={pick:null};TAB='accuse';renderCase();}
    if(a==='hint'){hint();}
    if(a==='partner'){partnerPanel();}
    if(a==='next'){nextAction().run();return;}
    if(a==='help'){helpSheet();return;}
    if(a==='coachgo'){const c=coachStep();if(c)c.go();return;}
    if(a==='confirm2'){if(ACCUSE&&ACCUSE.pick){const id=ACCUSE.pick;ACCUSE=null;commitLayer2(id);}else toast('اختار حد الأول');return;}
    if(a==='confirm'){if(ACCUSE&&ACCUSE.pick){const id=ACCUSE.pick;ACCUSE=null;commit(id);}else toast('اختار حد الأول');}
    if(a==='cmp'){comparePair();return;}
    if(a==='confront'){doConfront();return;}
    if(a==='cancelacc'){ACCUSE=null;TAB='evidence';renderCase();}
  };
  app.onclick=handler; bottom.onclick=handler;
  app.oninput=e=>{
    if(e.target.id==='note'){ST.notes=e.target.value;clearTimeout(window._nt);window._nt=setTimeout(()=>{P.active=ST;save();},400);}
  };
  app.onkeydown=e=>{
    if(e.target.id==='q'&&e.key==='Enter'){e.preventDefault();const v=e.target.value.trim();if(v)sendQ(v);}
  };
}
function comparePair(){
  const sel=ST.pair||{};
  const stmts=ST.state.log.filter(x=>!x.me&&x.topic==='alibi');
  const entry=stmts[sel.s];
  if(!entry||!sel.e){toast('اختار جملة وورقة الأول');return;}
  const r=E.compare(CASE,entry,sel.e);
  ST.pairResult=r; P.active=ST; save(); haptic(12);
  if(r.verdict==='contradiction'){SFX.pin();toast('تناقض');} else SFX.tap();
  renderTab();
}
function doConfront(){
  const sel=ST.pair||{};
  const stmts=ST.state.log.filter(x=>!x.me&&x.topic==='alibi');
  const entry=stmts[sel.s]; if(!entry)return;
  ST.talk=entry.charId;
  const res=E.confront(CASE,entry.charId,ST.state);
  P.active=ST; save();
  TAB='talk'; renderCase();
  if(res.shift)toast('الرواية انكسرت');
  speak(res.text,res.voice);
}
function voiceOf(id){const s=CASE.cast.find(x=>x.id===id);return s?s.voice:{pitch:1,rate:1};}
function sendQ(q){
  const id=ST.talk||CASE.cast[0].id, s=CASE.cast.find(x=>x.id===id);
  ST.state.log.push({me:true,charId:id,text:q,i:ST.state.log.length});
  const res=E.ask(CASE,id,q,ST.state);
  const last=ST.state.log[ST.state.log.length-1];
  if(last&&!last.me)last.i=ST.state.log.length-1;
  if(res.unlock&&ST.unlocked.indexOf(res.unlock)<0){ST.unlocked.push(res.unlock);toast('دليل جديد دخل الملف');SFX.pin();haptic(18);}
  P.active=ST;save();renderTab();refreshBottom();
  if(ST.tutorial)renderCase();
  const chat=$('#chat'); if(chat)chat.scrollIntoView({block:'end'});
  speak(res.text,s.voice);
  if(res.shift){toast('الرواية اتغيرت — بص على المقارنة');}
  const ans=ST.state.log.filter(x=>!x.me).length;
  if(ans===2||ans===5){const p=partnerSays(ans===2?'press':'pin');setTimeout(()=>{toast('عم فؤاد: '+p.text);},900);}
}
function hint(){
  const un=ST.unlocked.length, asked=ST.state.log.filter(x=>!x.me).length;
  const locked=CASE.evidence.filter(e=>e.via&&!ST.unlocked.includes(e.via)).length;
  const shifts=ST.state.log.filter(x=>x.shift).length;
  let msg;
  if(!asked)msg='لسه محدش اتسأل. الاستجواب بيفتح حاجات مش موجودة في الورق.';
  else if(locked)msg='في حاجة لسه ماوصلناش. اسأل الناس عن اللي ضاع بالظبط، ومين كان عارف هو فين.';
  else if(!shifts)msg='جرّب تسأل نفس الشخص عن الوقت مرتين. الرواية اللي بتتغير هي اللي بتفضح.';
  else if(!ST.pinned.length)msg='ثبّت الأدلة اللي بتحط حد في المكان في نفس الدقيقة.';
  else msg='شوف مين الوحيد اللي عنده سجل بيحطه جوه المكان، وكلامه عن مكانه التاني مش متساند بحاجة.';
  overlay.innerHTML=`<div class="sheet"><div class="box"><h3>مساعدة</h3><p style="font-family:var(--serif);font-size:16px;line-height:1.9">${msg}</p>
   <div class="row"><button class="btn btn-ghost" data-c="1">تمام</button></div></div></div>`;
  overlay.onclick=e=>{if(e.target.closest('[data-c]')||e.target===overlay)overlay.innerHTML='';};
}
function accuseSheet(){
  let pick=null;
  overlay.innerHTML=`<div class="sheet"><div class="box">
    <h3>مين الفاعل؟</h3>
    <p class="small">القرار نهائي. لو غلطت هقولك إيه اللي ضيّعك، وهتشوف الحقيقة كلها.</p>
    <div class="pick">
      ${CASE.cast.map(s=>`<button data-p="${s.id}">${s.name} <span class="small">${s.role}</span></button>`).join('')}
    </div>
    <button class="btn btn-primary" data-go="1" disabled style="opacity:.5">اتهمه</button>
    <div class="row"><button class="btn btn-ghost" data-c="1">لسه مش متأكد</button></div>
  </div></div>`;
  const go=$('[data-go]',overlay);
  go.removeAttribute('disabled'); go.style.opacity='.45';
  go.addEventListener('click',ev=>{ev.stopPropagation();ev.preventDefault();if(pick){try{haptic(24);commit(pick);}catch(e){toast('خطأ: '+e.message);}}else{toast('اختار حد الأول');}});
  overlay.onclick=e=>{
    const p=e.target.closest('[data-p]');
    if(p){pick=p.dataset.p;[...overlay.querySelectorAll('[data-p]')].forEach(x=>x.classList.toggle('sel',x===p));
      go.style.opacity='1';haptic(8);SFX.tap();return;}

    if(e.target.closest('[data-c]')||e.target===overlay)overlay.innerHTML='';
  };
}
function commit(id){
 try{return commitInner(id);}catch(err){toast('خطأ: '+err.message);console.error(err);}
}
function commitInner(id){
  const ok=id===CASE.culprit;
  ST.solved=ok; ST.answer=id; ST.endedAt=Date.now();
  if(!ok){finalize(false);return;}
  if(!ST.tutorial)P.solved++;
  const tk=todayKey();
  if(P.lastDay!==tk){P.streak=(P.lastDay===tk-1||P.lastDay===prevDayKey(tk))?P.streak+1:1;P.lastDay=tk;}
  if(ST.tutorial)P.tutorialDone=1;
  if(CASE.layer2&&CASE.layer2.evidence&&CASE.layer2.evidence.length){
    ST.layer2={picked:null,done:false};
    P.active=ST; save(); reveal(true,id); return;
  }
  finalize(true);
}
function finalize(ok){
  const s=CASE.cast.find(x=>x.id===ST.answer);
  if(ST.tutorial){P.active=null;save();reveal(ok,ST.answer);return;}
  P.history=P.history||[];
  P.history.push({seed:CASE.seed,title:CASE.title,place:CASE.place,day:fmtDay(new Date()),
    solved:ok,deep:ST.deep===true,no:P.history.length+1});
  if(P.history.length>60)P.history=P.history.slice(-60);
  if(ok){P.fees=(P.fees||0)+feeOf(CASE.level)+(ST.deep?DEEP_BONUS:0);P.rep=Math.min(100,(P.rep||50)+3+(ST.deep?2:0));}
  else{P.rep=Math.max(0,(P.rep||50)-1);}
  if(!ok){
    P.cold=P.cold||[];
    P.cold.push({seed:CASE.seed,level:CASE.level,title:CASE.title,place:CASE.place,
      day:fmtDay(new Date()),returnAt:dayNum()+7,missed:s?s.name:'',culprit:CASE.culpritName});
  } else if(P.cold&&P.cold.length){P.cold=P.cold.filter(c=>c.seed!==CASE.seed);}
  try{
    if(!ok&&s){remember(s.name,s.g,s.role,s.reg,'wronged');}
    else if(ok){CASE.cast.forEach(c=>{
      if(c.id===CASE.culprit)return;
      const h=ST.state.hostility[c.id]||0;
      const q=ST.state.log.filter(x=>x.charId===c.id&&!x.me).length;
      if(q>0&&h<=1)remember(c.name,c.g,c.role,c.reg,'helped');
    });}
  }catch(e){}
  P.active=null; P.todaySeed=P.todaySeed||todayKey(); save();
  reveal(ok,ST.answer);
}
function commitLayer2(id){
  const L=CASE.layer2, ok=id===L.answer;
  ST.deep=ok; ST.layer2={picked:id,done:true,ok:ok};
  finalize(true);
  reveal2(ok,id);
}
function askRefuse(){
  overlay.innerHTML=`<div class="sheet"><div class="box">
      <h3>ترفض الملف؟</h3>
      <p class="small">لو رفضت، الملف بيرجع للمكتب ومفيش أتعاب. سمعتك بتنقص ${E.ar(3)}، والملف مش هيرجعلك تاني.</p>
      <div class="row"><button class="btn btn-primary" data-s="yes">ارفض الملف</button></div>
      <div class="row"><button class="btn btn-ghost" data-s="no">خلاص، هفتحه</button></div>
    </div></div>`;
  overlay.onclick=e=>{const b=e.target.closest('[data-s]');if(!b)return;overlay.innerHTML='';
    if(b.dataset.s==='yes')refuseCase();};
}
function refuseCase(){
  stopTick(); ST.refused=true; ST.endedAt=Date.now();
  P.rep=Math.max(0,(P.rep||50)-3);
  P.history=P.history||[];
  P.history.push({seed:CASE.seed,title:CASE.title,place:CASE.place,day:fmtDay(new Date()),
    solved:false,refused:true,no:P.history.length+1});
  if(P.history.length>60)P.history=P.history.slice(-60);
  P.active=null; save(); SFX.bad();
  overlay.innerHTML=`<div class="veil"><div class="stage">
    <div class="lab">الملف رجع</div>
    <h2>رفضت الملف.</h2>
    <div class="sub">${CASE.title} · ${CASE.place}</div>
    <div class="verdict bad"><b>اللي اتحسب</b>مفيش أتعاب. سمعتك نقصت ${E.ar(3)} وبقت ${E.ar(P.rep)}. مفيش حاجة تانية، والملف مش هيرجعلك.</div>
    <div class="row"><button class="btn btn-primary" data-x="new">قضية تانية</button></div>
    <div class="row"><button class="btn btn-ghost" data-x="home">الملفات</button></div>
  </div></div>`;
  overlay.onclick=e=>{const b=e.target.closest('[data-x]');if(!b)return;const x=b.dataset.x;overlay.innerHTML='';haptic(10);
    if(x==='new')startCase(Math.floor(Math.random()*1e9),{});
    if(x==='home')go('home');};
}
function prevDayKey(tk){const y=Math.floor(tk/10000),m=Math.floor(tk/100)%100,d=tk%100;const dt=new Date(y,m-1,d-1);return dt.getFullYear()*10000+(dt.getMonth()+1)*100+dt.getDate();}
function reveal(ok,pickedId){
  stopTick(); bottom.classList.add('hidden');
  const c=CASE.cast.find(x=>x.id===CASE.culprit), w=CASE.cast.find(x=>x.id===pickedId);
  const v=CASE.verdicts[pickedId]||{};
  SFX.sting(); setTimeout(()=>ok?SFX.good():SFX.bad(),700);
  overlay.innerHTML=`<div class="veil"><div class="stage">
    <div class="lab">${ok?'القضية اتقفلت':'غلط'}</div>
    <h2>${ok?'برافو. جبتها من الأدلة.':'مش هو ده اللي عملها.'}</h2>
    <div class="sub">${CASE.title} · ${CASE.place} · ${CASE.timeLabel}</div>
    ${ok?'':`<div class="verdict bad"><b>اللي ضيّعك</b>${w.name}: ${v.misread||''}<br><br>${v.whyNot||''}</div>`}
    <div class="lab" style="margin-top:18px">سلسلة الاستنتاج</div>
    ${CASE.chain.map((st,i)=>`<div class="step" style="animation-delay:${.25+i*.45}s"><span class="no">${E.ar(i+1)}</span><p>${st.text}</p></div>`).join('')}
    <div class="culprit" style="animation-delay:${.3+CASE.chain.length*.45}s">
      <div class="por"><span>${initial(c.name)}</span></div>
      <div><div class="nm">${c.name}</div><div class="rl">${c.role} — هو اللي عملها</div></div>
    </div>
    <div class="row" style="animation:rise .5s ${.6+CASE.chain.length*.45}s forwards;opacity:0">
      <button class="btn btn-primary" data-x="${ok&&CASE.layer2?'layer2':'new'}">${ok&&CASE.layer2?'القضية لسه مفتوحة — افتح الطبقة التانية':'قضية تانية'}</button>
    </div>
    <div class="row" style="animation:rise .5s ${.75+CASE.chain.length*.45}s forwards;opacity:0">
      <button class="btn btn-ghost" data-x="home">الملفات</button>
      <button class="btn btn-ghost" data-x="again">اسمع الحل</button>
    </div>
    <div class="small" style="margin-top:16px;animation:rise .5s ${.9+CASE.chain.length*.45}s forwards;opacity:0">
      ${ok?`عدادك بقى ${E.ar(P.streak)} يوم متتابع · ${E.ar(P.solved)} قضية اتحلّت`:`المستوى هيفضل زي ما هو، والقضية الجديدة هتيجي بنفس الصعوبة`}
    </div>
  </div></div>`;
  overlay.onclick=e=>{
    const b=e.target.closest('[data-x]'); if(!b)return;
    const x=b.dataset.x; overlay.innerHTML=''; haptic(10);
    if(x==='new')startCase(Math.floor(Math.random()*1e9),{});
    if(x==='layer2'){TAB='layer2';ACCUSE={pick:null};renderCase();}
    if(x==='home')go('home');
    if(x==='again')speak(CASE.chain.map(s=>s.text).join('. '),{pitch:.95,rate:.95});
  };
}


/* ---------- flashback: reconstruction sheet ---------- */
let FB=null, FBR=null;
const BEATLBL=['قبل الحادثة','دقيقة الحادثة','لحظة الحادثة','بعد الحادثة'];
function openFlash(sid){
  const f=E.buildFlash(CASE,sid);
  FB={f,p:0,seen:{},spoken:{},sid,playing:false};
  overlay.innerHTML=`<div class="veil fb"><div class="stage recon">
    <div class="rhead"><span class="lab">إعادة تمثيل — بناءً على كلام ${f.name}</span><span class="rstamp">غير معتمد</span></div>
    <div class="rsub">${f.role} · ${CASE.place} · ${CASE.timeLabel}</div>
    <div class="rbeats" id="rbeats">
      ${f.beats.map((b,i)=>`<div class="rbeat" data-b="${i}"><span class="rt">${BEATLBL[i]}</span><p>${b.text}</p></div>`).join('')}
    </div>
    <input class="rbar" id="scrub" type="range" min="0" max="1" step="0.01" value="0">
    <div class="rctl">
      <button data-f="play" id="playbtn">شغّل</button>
      <button data-f="back">خطوة ورا</button>
      <button data-f="fwd">خطوة قدام</button>
      <button data-f="close">اقفل</button>
    </div>
    <div class="rlabel">علامات على الورقة — دوس على أي واحدة</div>
    <div class="rmarks">
      ${f.spots.map((sp,i)=>`<button class="rmark" data-spot="${i}"><b>${E.ar(i+1)}</b>${sp.label}</button>`).join('')}
    </div>
    <div id="spotbox"></div>
  </div></div>`;
  drawFlash(0);
  overlay.onclick=e=>{
    const sp=e.target.closest('[data-spot]');
    if(sp){showSpot(+sp.dataset.spot);return;}
    const b=e.target.closest('[data-f]'); if(!b)return;
    const a=b.dataset.f;
    if(a==='close'){stopFB();overlay.innerHTML='';return;}
    if(a==='play'){FB.playing?stopFB():playFB();return;}
    if(a==='back'){stopFB();drawFlash(Math.max(0,FB.p-0.34));}
    if(a==='fwd'){stopFB();drawFlash(Math.min(1,FB.p+0.34));}
  };
  overlay.oninput=e=>{if(e.target.id==='scrub'){stopFB();drawFlash(+e.target.value);}};
}
function drawFlash(p){
  FB.p=p;
  const sc=$('#scrub'); if(sc&&+sc.value!==p)sc.value=p;
  const bi=FB.f.beats.reduce((acc,b,i)=>p>=b.p-0.001?i:acc,0);
  overlay.querySelectorAll('.rbeat').forEach((el,i)=>el.classList.toggle('on',i===bi));
  const pb=$('#playbtn'); if(pb)pb.textContent=FB.playing?'وقف':'شغّل';
  if(!FB.spoken[bi]){FB.spoken[bi]=1;speak(FB.f.beats[bi].text,FB.f.voice);}
}
function playFB(){
  FB.playing=true; const t0=performance.now(), from=FB.p>=1?0:FB.p;
  const step=(t)=>{ if(!FB.playing)return;
    const p=Math.min(1,from+(t-t0)/7000); drawFlash(p);
    if(p<1)FBR=requestAnimationFrame(step); else {FB.playing=false;drawFlash(1);} };
  FBR=requestAnimationFrame(step);
}
function stopFB(){FB&&(FB.playing=false);if(FBR){cancelAnimationFrame(FBR);FBR=null;}const pb=$('#playbtn');if(pb)pb.textContent='شغّل';}
function showSpot(i){
  const sp=FB.f.spots[i]; FB.seen[i]=1;
  const btn=overlay.querySelector('[data-spot="'+i+'"]'); if(btn)btn.classList.add('seen');
  const box=$('#spotbox');
  box.innerHTML=`<div class="spotbox"><h4>علامة ${E.ar(i+1)} — ${sp.label}</h4><p>${sp.detail}</p>
    ${sp.ev?`<div class="row"><button class="btn btn-ghost btn-sm" data-pin2="${sp.ev}">ثبّت في الدفتر</button></div>`:''}</div>`;
  SFX.pin(); haptic(12); speak(sp.label+'. '+sp.detail,FB.f.voice);
  box.onclick=e=>{const b=e.target.closest('[data-pin2]');if(!b)return;
    if(ST.pinned.indexOf(b.dataset.pin2)<0){ST.pinned.push(b.dataset.pin2);save();toast('اتثبت في الدفتر');}
    b.textContent='متثبت';};
}

function reveal2(ok,pickedId){
  const L=CASE.layer2, inst=CASE.cast.find(x=>x.id===L.answer), w=CASE.cast.find(x=>x.id===pickedId);
  SFX.sting(); setTimeout(()=>ok?SFX.good():SFX.bad(),700);
  overlay.innerHTML=`<div class="veil"><div class="stage">
    <div class="lab">الطبقة التانية</div>
    <h2>${ok?'كملت الحقيقة.':'اللي وراه لسه طلع.'}</h2>
    <div class="sub">${CASE.title} · ${CASE.place}</div>
    ${ok?'':`<div class="verdict bad"><b>اللي ضيّعك</b>${w?w.name:''} مش هو اللي رتّب الحكاية.</div>`}
    ${L.why?`<div class="ev" style="margin-top:12px"><div class="ev-top"><span class="ev-kind">ليه</span><span class="ev-title">السبب اللي في الملف</span></div><p>${L.why}</p></div>`:''}
    <div class="lab" style="margin-top:16px">اللي كان تحت</div>
    ${L.chain.map((st,i)=>`<div class="step" style="animation-delay:${.25+i*.45}s"><span class="no">${E.ar(i+1)}</span><p>${st.text}</p></div>`).join('')}
    <div class="culprit" style="animation-delay:${.3+L.chain.length*.45}s">
      <div class="por"><span>${initial(inst.name)}</span></div>
      <div><div class="nm">${inst.name}</div><div class="rl">${inst.role} — اللي كان ورا الحكاية</div></div>
    </div>
    <div class="row"><button class="btn btn-primary" data-x="new">قضية تانية</button></div>
    <div class="row"><button class="btn btn-ghost" data-x="home">الملفات</button></div>
    ${ST.tutorial?`<div class="ev" style="margin-top:12px"><div class="ev-top"><span class="ev-kind">آخر الدرس</span><span class="ev-title">خلصت التوتوريال</span></div><p>دي كانت قضية تعليمية — من هنا القضايا بتبدأ من غير مساعدة، والملفات اللي بتحلها بتتحسب في ملفك.</p></div>`:''}
    <div class="small" style="margin-top:14px">${ST.tutorial?(ok?'قفلت الملف بالكامل. القضية دي تعليمية، فمفيش أتعاب ولا حساب في ملفك.':'الملف اتقفل، بس الحقيقة الكاملة فاتتك.'):(ok?`الملف ده اتقفل بالكامل. أتعابك زادت ${E.ar(feeOf(CASE.level)+DEEP_BONUS)} ج — الإجمالي ${E.ar(P.fees||0)} ج.`:'الملف اتقفل، بس الحقيقة الكاملة فاتتك.')}</div>
  </div></div>`;
  overlay.onclick=e=>{const b=e.target.closest('[data-x]');if(!b)return;const x=b.dataset.x;overlay.innerHTML='';haptic(10);
    if(x==='new')startCase(Math.floor(Math.random()*1e9),{});
    if(x==='home')go('home');};
}

/* ---------- boot ---------- */
loadVoices();
if('serviceWorker' in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));}
document.addEventListener('visibilitychange',()=>{if(document.hidden)save();});
window.addEventListener('beforeunload',save);
if(P.todaySeed!==todayKey()){P.todaySeed=todayKey();save();}
if(P.active&&!P.active.solved){resumeCase();}
else if(!P.tutorialDone){startCase(9,{tutorial:true});}
else{go('home');}
})();
