/* Balagh engine: backward case construction, independent solver, interrogation */
(function(root){
const D = root.DATA || (typeof require!=='undefined' ? require('./data.js') : null);

/* ---------- helpers ---------- */
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;}}
function mk(seed){const r=mulberry32(seed);return {
  f:r,int:(a,b)=>a+Math.floor(r()*(b-a+1)),
  pick:arr=>arr[Math.floor(r()*arr.length)],
  some:(arr,n)=>{const c=arr.slice(),out=[];while(n-->0&&c.length)out.push(c.splice(Math.floor(r()*c.length),1)[0]);return out;},
  chance:p=>r()<p};}
const AR=['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
function ar(n){return String(n).replace(/[0-9]/g,d=>AR[+d]);}
function clock(h,m){h=((h%24)+24)%24;const h12=h%12===0?12:h%12;const part=h<12?'الصبح':h<16?'بعد الضهر':h<20?'بالليل':'بالليل';return ar(h12)+':'+ar(String(m).padStart(2,'0'))+' '+part;}
function norm(s){return (s||'').replace(/[\u064B-\u0652\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[ؤئ]/g,'ء').replace(/[^\u0621-\u064Aa-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();}
const vf=(s,m,f)=>s.g==='m'?m:f;
function G(s){const m=s.g==='m';return {n:s.name,he:m?'هو':'هي',anh:m?'إنه':'إنها',kan:m?'كان':'كانت',
 b:m?'بيقول':'بتقول',arf:m?'عارف':'عارفة',shaf:m?'شاف':'شافت',maah:m?'معاه':'معاها',
 bta:m?'بتاعه':'بتاعها',fakr:m?'فاكره':'فاكراها',dakh:m?'داخل':'داخلة',aad:m?'قاعد':'قاعدة',
 dokh:m?'بيدخن':'بتدخن',shra:m?'اشتراه':'اشترته',labs:m?'لابسه':'لابساه',
 bkhb:m?'بيخبي':'بتخبي',lf:m?'بيلف':'بتلف',ghy:m?'بيغيّر':'بتغيّر',bkm:m?'بيكلم':'بتكلم'};}
const STYLE={m_young:{pitch:1.05,rate:1.03},m_mid:{pitch:0.95,rate:1.0},m_old:{pitch:0.78,rate:0.88},f_young:{pitch:1.3,rate:1.04},f_mid:{pitch:1.15,rate:1.0},f_old:{pitch:1.02,rate:0.9}};
const REG={
 baladi:{pre:['يا بيه، ','والنبي، ','أنا غلبان، '],tag:'بلديات'},
 educated:{pre:['بصراحة، ','خليني أقولها بهدوء، ','الموضوع مش معقد، '],tag:'متعلم'},
 shababi:{pre:['يعني، ','بص، ','أنا مالي، '],tag:'شبابي'},
 kebir:{pre:['يا ابني، ','أنا عشت سنين، ','خلّيني أفهمك، '],tag:'كبير في السن'}
};
function regFor(role,i){const r=norm(role);
 if(/بواب|صبي|عامل|سواق|تحميل|مساعد|صنايعي/.test(r))return 'baladi';
 if(/دكتور|صيدلي|محاسب|مدير|مراجع|سكرتيرة|مشرف|أمين/.test(r))return 'educated';
 return i%3===0?'kebir':i%2===0?'shababi':'baladi';}

/* ---------- cast ---------- */
const MALE_ROLES=['بواب','صبي','سواق','صنايعي','عامل','فني','مساعد','مندوب','شيخ','ساكن الدور'];
const FEMALE_ROLES=['سكرتيرة','عاملة','مساعدة','بائعة','أمينة','ساكنة'];
function roleGender(role){
  const n=norm(role);
  if(FEMALE_ROLES.some(x=>n.includes(norm(x))))return 'f';
  if(MALE_ROLES.some(x=>n.includes(norm(x))))return 'm';
  return 'any';
}
function buildCast(r,scene,count,recall){
  const roles=r.some(scene.roles.slice(1),count);
  if(recall&&recall.length){
    const out=[];
    recall.slice(0,Math.min(recall.length,count)).forEach(p=>{
      let ri=roles.findIndex(role=>norm(role)===norm(p.role||'')&&(roleGender(role)==='any'||roleGender(role)===p.g));
      if(ri<0)ri=roles.findIndex(role=>{const g=roleGender(role);return g==='any'||g===p.g;});
      if(ri<0)ri=0;
      const role=roles.splice(ri,1)[0]||p.role||'عامل';
      out.push({id:'c'+out.length,name:p.name,g:p.g,role,reg:p.reg||regFor(role,0),stance:p.stance||null,
        portrait:{skin:r.int(0,5),hair:r.int(0,4),glasses:r.chance(.28),beard:p.g==='m'&&r.chance(.5),hijab:p.g==='f'&&r.chance(.5),age:r.int(0,2)}});
    });
    const rest=buildCastNew(r,scene,count-out.length,roles,out.map(x=>x.name));
    rest.forEach(c=>{c.id='c'+(out.length);out.push(c);});
    return out.map((c,i)=>Object.assign(c,{id:'c'+i,styleKey:(c.g==='m'?(i%2?'m_mid':'m_young'):(i%2?'f_mid':'f_young'))}));
  }
  return buildCastNew(r,scene,count,roles);
}
function buildCastNew(r,scene,count,rolesIn,exclude){
  const roles=rolesIn||r.some(scene.roles.slice(1),count);
  const ex=exclude||[];
  const pool=D.names.filter(n=>ex.indexOf(n.n)<0);
  const picked=[];
  roles.forEach(role=>{
    const g=roleGender(role);
    const idx=pool.findIndex(n=>g==='any'||n.g===g);
    const nm=idx>=0?pool.splice(idx,1)[0]:pool.splice(0,1)[0];
    picked.push({role,nm});
  });
  const names=picked.map(x=>x.nm);
  const roleList=picked.map(x=>x.role);
  return names.map((nm,i)=>({
    id:'c'+i,name:nm.n,g:nm.g,role:roleList[i]||'عامل',
    reg:regFor(roleList[i]||'عامل',i),
    styleKey:(nm.g==='m'?(i%2?'m_mid':'m_young'):(i%2?'f_mid':'f_young')),
    portrait:{skin:r.int(0,5),hair:r.int(0,4),glasses:r.chance(.28),beard:nm.g==='m'&&r.chance(.5),
      hijab:nm.g==='f'&&r.chance(.5),age:r.int(0,2)}
  }));
}

/* ---------- case ---------- */
function buildCase(seed,level,recall){
  level=Math.max(1,Math.min(6,level||1));
  const r=mk(seed);
  const scene=r.pick(D.scenes), area=r.pick(D.areas);
  const nSusp=level<=1?3:level<=3?4:level<=4?5:6;
  const cast=buildCast(r,scene,nSusp,recall);
  (function uniqueNames(){
    const used={};
    const spare=D.names.map(n=>n.n).filter(n=>!cast.some(c=>c.name===n));
    cast.forEach(c=>{
      if(used[c.name]){const rep=spare.shift();if(rep)c.name=rep;}
      used[c.name]=1;
    });
  })();
  /* a returning face who was wrongly accused can, rarely, be the one who arranged it */
  const turnRec=(recall||[]).find(p=>p.turn);
  let turnId=null;
  if(turnRec){const hit=cast.find(c=>c.name===turnRec.name);if(hit)turnId=hit.id;}
  let culprit=cast[r.int(0,cast.length-1)].id;
  if(turnId&&culprit===turnId){const others=cast.filter(c=>c.id!==turnId);culprit=others[r.int(0,others.length-1)].id;}
  const h=r.int(10,20), m=r.pick([5,10,15,20,25,30,35,40,45,50,55]);
  const t0=clock(h,m), t1=clock(h,m+18);
  const flavors=['record','trace','witness','missing','timeline','motive'];
  const flavor=flavors[Math.floor(r.f()*flavors.length)];
  const C={seed,level,flavor,sceneId:scene.id,area,place:scene.label,crime:scene.crime,
    item:scene.item,loss:scene.loss,complainant:scene.roles[0],cast,culprit,
    timeLabel:t0,windowEnd:t1,evidence:[],chain:[],verdicts:{},facts:{},
    title:'',brief:'',question:'مين اللي عمل كده؟',turnId,
    clockSec:level<=1?1500:level===2?1200:level===3?1020:900};
  const ev=o=>{C.evidence.push(Object.assign({id:'e'+(C.evidence.length+1),decaySec:null,critical:true,via:null},o));return C.evidence[C.evidence.length-1];};

  /* claims: everyone was somewhere else, at the crime window */
  cast.forEach(s=>{
    const cl=r.pick(D.claimsPool);
    s.claim=cl.p; s.claimThere=cl.there; s.claimProof=cl.proof;
    s.claimTime=clock(h,Math.max(0,Math.min(55,m+(r.int(-10,10)))));
  });

  /* innocents: each alibi is proven */
  const innocents=cast.filter(s=>s.id!==culprit);
  innocents.forEach((s,i)=>{
    const useProof=i%2===0;
    const text=useProof
      ? s.claimProof(G(s)).replace('{t}',s.claimTime)
      : phoneProof(r,s,C);
    ev({kind:useProof?'testimony':'record',title:useProof?'شهادة تثبت كلامه'.replace('كلامه',vf(s,'كلامه','كلامها')):'سجل موبايل',text,about:s.id,atScene:false,refutes:false,critical:true});
  });

  cast.find(x=>x.id===culprit).claimTime=t0;
  /* the break: proof the culprit was inside at the crime minute */
  const breakKinds=['cam','finger','receipt','cell','attendance','neighbor','tuktuk'];
  const bk=r.pick(breakKinds);
  const culpritC=cast.find(s=>s.id===culprit);
  const breakEv=ev({kind:'record',title:D.recordKinds.find(k=>k.id===bk).label,
    text:sceneProof(r,bk,culpritC,C),about:culprit,atScene:true,refutes:true,critical:true});

  /* flavour extras */
  if(flavor==='trace'){
    const tr=r.pick(D.traces); const d=traceDetail(r,tr,culpritC);
    ev({kind:'trace',title:tr.n,text:d.traceText,about:null,atScene:true,refutes:false,critical:true});
    ev({kind:'doc',title:'تفصيلة في المكان',text:d.attrText,about:culprit,atScene:null,refutes:false,critical:true});
    C.facts.trace={name:tr.n,key:d.key};
  }
  if(flavor==='witness'){
    const spot=r.pick(['الشباك اللي على الحوش','باب الجراج','الكشك اللي على الناصية','سلم العمارة اللي جنب']);
    const why=r.pick(['كان مقفول بقفل حديد من يومين','اللمبة اللي فيه محروقة من أسبوع','اتغطى بشبكة بناء الشهر اللي فات','ملوش غير ضلفة واحدة سودة ومابتفتحش']);
    ev({kind:'doc',title:'ورقة صيانة',text:'ورقة صيانة في '+C.place+' بتقول إن '+spot+' '+why+'.',about:null,atScene:null,refutes:false,critical:true});
    culpritC.falseSight=spot;
  }
  if(flavor==='missing'){
    const miss=D.sceneMissing[scene.id]||{n:'حاجة من المكان',d:'حاجة من المكان'};
    const hide=r.pick(D.hideSpots);
    ev({kind:'absence',title:'اللي مش موجود',text:miss.d+' — مش موجود في '+hide+'، والمكان اتفتح بعناية ومفيش أي كسر.',about:null,atScene:null,refutes:false,critical:true});
    C.facts.missing={obj:miss.n,objDesc:miss.d,hide};
    ev({kind:'testimony',title:'كلام في التحقيق',text:'',about:culprit,atScene:true,refutes:true,critical:true,via:'object'});
    C.facts.slip=C.evidence[C.evidence.length-1].id;
  }
  if(flavor==='timeline'){
    const far=r.pick(['الجيم','بيت والدته','الشغل التاني','الورشة اللي في المنطقة التانية','السوق']);
    const mins=r.int(35,55);
    ev({kind:'doc',title:'حساب المسافة',text:'الطريق من المكان ده لحد '+far+' بياخد '+ar(mins)+' دقيقة على الأقل في الزحمة دي، ومفيش طريق أسرع.',about:null,atScene:null,refutes:false,critical:true});
    C.facts.timeline={far,mins};
  }
  if(flavor==='motive'){
    const sc=r.pick(innocents);
    ev({kind:'doc',title:'إيصال سداد',text:'إيصال سداد باسم '+sc.name+' الساعة '+clock(h-2,30)+' بمبلغ كان عليه، يعني الدافع اللي الكل بيتكلم عنه اتلغى قبل الحادثة بساعتين.',about:sc.id,atScene:null,refutes:false,critical:true});
    const hidden=r.pick(['إيصال رهن في محل دهب','رسالة من حد بيطالبه بفلوس','قسط متأخر عليه','ورقة توكيل على شقة']);
    ev({kind:'doc',title:'حاجة في جيب',text:hidden+' باسم '+culpritC.name+'، ولقوها في '+C.place+' نفسها.',about:culprit,atScene:true,refutes:false,critical:true});
  }

  /* red herrings, small secrets, decay */
  const trapCount=level<=1?1:level<=3?2:3;
  r.some(innocents,Math.min(trapCount,innocents.length)).forEach((s,i)=>{
    const kind=i%3;
    if(kind===0){
      const o=r.pick(D.objects);
      ev({kind:'trace',title:'حاجة ملك حد',text:o.d+' موجود في '+C.place+'، و'+s.name+' '+vf(s,'بيقول','بتقول')+' '+vf(s,'إنه مش عارف','إنها مش عارفة')+' حاجة عنه.',about:s.id,atScene:false,refutes:false,critical:false,decaySec:420});
      s.trap='الحاجة اللي لقوها بتاعته، بس هي من شغله اليومي في المكان';
    } else if(kind===1){
      ev({kind:'testimony',title:'شهادة في الشارع',text:'واحد من اللي في الشارع قال إنه شاف '+s.name+' في الشارع اللي فيه '+C.place+' قبل الحادثة بربع ساعة.',about:s.id,atScene:false,refutes:false,critical:false,decaySec:480});
      s.trap='شافوه قريب من المكان، بس قبل الحادثة بربع ساعة';
    } else {
      s.secret=r.pick(['كان بياخد سجاير من المخزن من غير علم صاحبه','كان خارج قبل ميعاده بنص ساعة','بياخد من الكاشير وبيرجع تاني يوم','كان بيكلم حد مش المفروض يكلمه']);
      ev({kind:'testimony',title:'حاجة مش واضحة',text:s.name+' '+vf(s,'بيلف','بتلف')+' حوالين سؤال صغير و'+vf(s,'بيغيّر','بتغيّر')+' الموضوع، والحاجة اللي '+vf(s,'بيخبيها','بتخبيها')+' مالهاش علاقة بالسرقة نفسها.',about:s.id,atScene:false,refutes:false,critical:false,decaySec:600});
      s.trap='عنده حاجة بيخبيها، بس هي مش الجريمة';
    }
  });

  buildKnowledge(r,C,flavor);
  buildChain(r,C,flavor,breakEv);
  C.layer2=buildLayer2(r,C);
  C.title=makeTitle(r,C,flavor);
  C.brief=makeBrief(r,C);
  C.culpritName=culpritC.name;
  return C;
}

/* ---------- text ---------- */
function phoneProof(r,s,C){
  const far=r.pick(['المعادي','شبرا','حلوان','مدينة نصر','الهرم']);
  const k=r.int(2,5);
  return 'سجل الشبكة بيقول إن موبايل '+s.name+' كان الساعة '+s.claimTime+' على برج في '+far+'، بعيد عن '+C.place+' بحوالي '+ar(k)+' كيلو، ومفيش أي إشارة على البرج اللي بيغطي '+C.place+' في الوقت ده.';
}
function sceneProof(r,kind,s,C){
  const t=C.timeLabel, P=C.place;
  const cams=['اللي على باب المكان','اللي في المحل اللي جنب','اللي في الجراج اللي قصاد'];
  if(kind==='cam')return 'كاميرا '+r.pick(cams)+' سجّلت '+s.name+' جوه '+P+' الساعة '+t+'، والصورة واضحة والوش باين.';
  if(kind==='finger')return 'جهاز البصمة على باب '+P+' سجّل بصمة '+s.name+' الساعة '+t+'، والسجل مرتب ومحدش لعب فيه.';
  if(kind==='receipt')return 'ماكينة الكاشير في '+P+' طلعت إيصال باسم '+s.name+' الساعة '+t+'، والرقم متسجل في النظام.';
  if(kind==='cell')return 'برج الشبكة اللي بيغطي '+P+' سجّل موبايل '+s.name+' الساعة '+t+'، والخلية دي مابتوصلش غير للمكان ده والشوارع اللي حواليه.';
  if(kind==='attendance')return 'دفتر حضور '+P+' فيه توقيع '+s.name+' بالدخول الساعة '+t+'، والخط '+vf(s,'بتاعه','بتاعها')+'.';
  if(kind==='neighbor')return 'جار من العمارة اللي جنب '+P+' قال إنه شاف '+s.name+' '+vf(s,'داخل','داخلة')+' '+P+' الساعة '+t+'، لأنه كان واقف على باب عمارته بيشرب سيجارة.';
  if(kind==='tuktuk')return 'فاتورة توك توك باسم '+s.name+': من '+r.pick(['شبرا','العتبة','المعادي','فيصل'])+' لـ '+P+'، والتوقيت على الفاتورة '+t+'.';
  return 'سجل في '+P+' بيحط '+s.name+' جوه المكان الساعة '+t+'.';
}
function traceDetail(r,tr,s){
  if(tr.n==='عقب سيجارة'){const b=r.pick(['سجاير ماركة سودا','سجاير من النوع اللي بيدخنه الحرفيين','سجاير مستوردة']);return {key:b,traceText:'عقب سيجارة من '+b+' مرمي جنب الباب.',attrText:'محدش في المكان بيدخن '+b+' غير '+s.name+'.'};}
  if(tr.n==='طبعة جزمة'){const z=r.pick(['٤٢','٤٣','٤٤']);return {key:z,traceText:'طبعة جزمة مقاس '+z+' في التراب اللي عند المدخل، والتراب لسه طري.',attrText:'مقاس جزمة '+s.name+' هو '+z+'، ومحدش تاني في المكان بالمقاس ده.'};}
  if(tr.n==='بقعة بني')return {key:'بوية',traceText:'بقعة بني غامق على السجادة، لونها لون بوية خشب.',attrText:'البوية دي بوية خشب مخصوصة، ومحدش بيشتغل بيها في المكان غير '+s.name+'.'};
  if(tr.n==='شعر')return {key:'شعر',traceText:'شعر طويل لزق في إطار الباب.',attrText:'الشعر ده طويل وغامق، والوحيد اللي شعره بالطول ده في المكان '+s.name+'.'};
  if(tr.n==='منديل')return {key:'أحمر شفايف',traceText:'منديل ورق فيه أثر أحمر شفايف، مرمي تحت الكرسي.',attrText:'أثر أحمر الشفايف ده نفس اللون اللي '+s.name+' بتحطه، ومحدش تاني في المكان بيحط اللون ده.'};
  return {key:'كوباية شاي',traceText:'كوباية شاي متملية نصها ولسه سخنة، على الترابيزة اللي جوه.',attrText:'الكوباية دي كوباية '+s.name+'، هو اللي بيشرب فيها وبيعمل شايه بنفسه.'};
}
function makeTitle(r,C,flavor){
  const t={record:['بلاغ في '+C.place,'ملف مفتوح: '+C.place,'ساعة واحدة في '+C.place],
   trace:['أثر صغير في '+C.place,'حاجة مرمية على الأرض'],
   witness:['الشاهد اللي مكانش بيشوف','كلام على الفاضي'],
   missing:['اللي مش موجود','حاجة ناقصة'],
   timeline:['دقيقة فرقت','الوقت اللي مش ماشي'],
   motive:['الدافع اللي اتلغى','ورقة في الجيب']};
  return r.pick(t[flavor]||t.record);
}
function makeBrief(r,C){
  const proc=(D.procedure&&D.procedure[r.int(0,D.procedure.length-1)])||'محضر في القسم';
  return 'بلاغ في '+C.place+'، '+C.area+' — '+proc+'. الحادثة حصلت حوالي الساعة '+C.timeLabel+'. اللي ضاع: '+C.loss+'. '+
   'المكان لسه زي ما هو ومحدش مشي، و'+ar(C.cast.length)+' ناس كانوا موجودين. كلامهم مش متطابق، والوقت بيمشي.';
}
function buildKnowledge(r,C,flavor){
  const c=C.cast.find(s=>s.id===C.culprit);
  C.cast.forEach(s=>{
    const isC=s.id===C.culprit, reg=REG[s.reg]||REG.baladi;
    const pre=reg.pre[0];
    s.k={
      alibi:isC
        ? ['أنا كنت '+s.claim+'، الساعة '+s.claimTime+'. مش فاهم ليه بتسألني أنا بالذات.',
           'قلت لك، أنا كنت '+s.claim+'. ومش عارف حاجة عن '+C.place+' الساعة دي.',
           'طيب… أنا عدّيت على '+C.place+' بس مادخلتش، وقفت على الباب دقيقتين وخلاص.']
        : ['أنا كنت '+s.claim+'، الساعة '+s.claimTime+'. وده متسجل، مش كلام.',
           'زي ما قلت: '+s.claim+'. وفي حاجة تثبت كلامي.',
           'أنا قلت كل اللي عندي، وكلامي مبيتغيرش. لو مش مصدق، شوف الورق.'],
      motive:isC?['مصلحتي إيه؟ أنا مالي وخلاص.','مفيش بيني وبينه حاجة.','فلوس؟ كلنا محتاجين فلوس، ده مش سبب.']:
                ['مفيش بيني وبينه أي مشكلة.','أنا مستفيد إيه؟ مفيش حاجة ناقصة عليّا.','لو كنت عايز حاجة كنت طلبتها، مش أسرقها.'],
      relation:isC?['عارفاه زي أي حد في الشغل.','بينا كلام شغل وخلاص.','كان بينا خلاف صغير، بس مش لدرجة دي.']:
                  ['علاقتي بيه عادية.','شغل وخلاص، ومفيش خلاف.','بينا كلام كتير، بس مفيش مشاكل.'],
      object:isC?['اللي ضاع؟ سمعت عنه بس.','مش عارف هو كان فين أصلاً.','مليش دعوة بالحكاية دي.']:
                 ['اللي أعرفه إنه كان في '+C.item+'.','شفت المكان بس مالمستش حاجة.','مش عارف حاجة عن اللي ضاع.'],
      suspect:['مش عايز أتهم حد من غير دليل.','كلهم ناس عاديين.','لو شفت حاجة غريبة هقول.'],
      self:['أنا؟ ليه أنا بالذات؟','أنا مش بتاع المشاكل دي.','اسأل أي حد، أنا ماليش في الحكايات دي.'],
      scene:['المكان زي ما انت شايفه.','مفيش حاجة غريبة فيه.','أنا شغال هنا كل يوم.'],
      general:['مش فاهم تقصد إيه بالظبط.','اسألني على حاجة في القضية وأنا أجاوب.','الكلام ده مش هيفيدك.']
    };
    if(!isC&&s.secret){
      s.k.self[1]='في حاجات مش تخصك، ومش هتكلم عنها.';
      s.k.self[2]='خلاص، الحكاية دي مالهاش لازمة.';
      s.secretLine='بص… أنا كنت '+s.secret+'. مكنتش عايز أقول عشان مش عايز مشاكل، بس عمري ما لمست حاجة من اللي ضاع.';
    }
    if(isC&&flavor==='witness'&&s.falseSight){
      s.claim='واقف عند '+s.falseSight+' بشوف الشارع'; s.claimThere=s.falseSight;
      s.k.alibi[0]='أنا كنت واقف عند '+s.falseSight+'، وشفت كل حاجة من هناك.';
      s.k.alibi[1]='قلت لك، واقف عند '+s.falseSight+'. مكانش ينفع أدخل جوه.';
      s.k.alibi[2]='طيب… أنا قربت من الباب شوية عشان أشوف أحسن. يمكن دخلت نص خطوة.';
    }
    if(isC&&flavor==='timeline'&&C.facts.timeline){
      s.claim='خرجت من هنا الساعة '+C.timeLabel+' وروحت '+C.facts.timeline.far; s.claimThere=C.facts.timeline.far;
      s.k.alibi[0]='أنا خرجت من هنا الساعة '+C.timeLabel+' على طول وروحت '+C.facts.timeline.far+'.';
      s.k.alibi[1]='قلت لك، خرجت الساعة '+C.timeLabel+' وروحت '+C.facts.timeline.far+'. مفيش دقيقة زيادة.';
      s.k.alibi[2]='طيب… يمكن اتأخرت '+ar(10)+' دقايق قبل ما أخرج. بس مش أكتر، أنا مش داخل حاجة.';
    }
    s.voice=STYLE[s.styleKey]||STYLE.m_mid;
    s.register=reg.tag;
    if(s.stance==='wronged'){
      s.startHostility=3;
      s.historyLine='إنت اللي اتهمتني قبل كده وطلع مش أنا. أنا لسه فاكر، ومش هساعدك زي المرة اللي فاتت.';
      s.k.alibi[0]=s.historyLine+' '+s.k.alibi[0];
      s.k.self[1]='إنت عارف رأيي فيك من المرة اللي فاتت.';
      s.noHedge=true;
    } else if(s.stance==='helped'){
      s.startHostility=0;
      s.historyLine='إنت وقفت معايا في قضية قبل كده، وأنا مش بنسى.';
      s.k.alibi[0]=s.historyLine+' '+s.k.alibi[0];
      s.k.relation[0]=s.k.relation[0]+' وأنا هقولك اللي أعرفه كله.';
      s.noHedge=true;
    }
    const rf=Object.keys(D.roleFlavor||{}).find(k=>norm(s.role).includes(norm(k)));
    s.flavor=D.roleFlavor&&D.roleFlavor[rf]?D.roleFlavor[rf]:null;
    s.k.alibi=s.k.alibi.map(x=>x);
  });
  if(flavor==='missing'&&C.facts.missing){
    c.k.object[1]='هو كان في '+C.facts.missing.hide+' أصلاً، يعني لو حد خده كان عارف هو فين.';
    const slip=C.evidence.find(e=>e.id===C.facts.slip);
    if(slip)slip.text='في كلامه في التحقيق قال بالحرف: «'+C.facts.missing.objDesc+' كان في '+C.facts.missing.hide+'». المعلومة دي مكانتش في محضر البلاغ، والمحضر بيقول إن اللي ضاع كان في '+C.item+' بس.';
  }
}
function buildChain(r,C,flavor,breakEv){
  const c=C.cast.find(s=>s.id===C.culprit), chain=[];
  chain.push({ev:breakEv.id,text:'الرواية الرسمية بتاعة '+c.name+': '+vf(c,'إنه كان ','إنها كانت ')+c.claim+' الساعة '+c.claimTime+'.'});
  if(flavor==='trace'){
    const tr=C.evidence.find(e=>e.kind==='trace'&&e.atScene);
    const attr=C.evidence.find(e=>e.title==='تفصيلة في المكان');
    chain.push({ev:tr.id,text:tr.text});
    chain.push({ev:attr.id,text:attr.text});
  } else if(flavor==='witness'){
    const doc=C.evidence.find(e=>e.title==='ورقة صيانة');
    chain.push({ev:doc.id,text:doc.text+' يعني اللي قال إنه شاف من هناك مكانش ممكن يشوف حاجة.'});
  } else if(flavor==='missing'){
    const slip=C.evidence.find(e=>e.id===C.facts.slip);
    const abs=C.evidence.find(e=>e.kind==='absence');
    chain.push({ev:abs.id,text:abs.text});
    if(slip)chain.push({ev:slip.id,text:slip.text});
  } else if(flavor==='timeline'){
    const t=C.evidence.find(e=>e.title==='حساب المسافة');
    chain.push({ev:t.id,text:t.text+' فالكلام ده مش ممكن يحصل في الوقت اللي هو قاله.'});
  } else if(flavor==='motive'){
    const m=C.evidence.find(e=>e.title==='حاجة في جيب');
    const s=C.evidence.find(e=>e.title==='إيصال سداد');
    chain.push({ev:s.id,text:s.text});
    chain.push({ev:m.id,text:m.text});
  }
  chain.push({ev:breakEv.id,text:breakEv.text});
  C.chain=chain;
  C.cast.forEach(s=>{
    if(s.id===C.culprit){C.verdicts[s.id]={ok:true};return;}
    const rec=C.evidence.find(e=>e.about===s.id&&e.atScene===false);
    C.verdicts[s.id]={ok:false,
      whyNot:(rec?rec.text+' ':'')+'ومفيش حاجة واحدة تحطه في '+C.place+' وقت الحادثة.',
      misread:s.trap||'مفيش حاجة تربطه بالحادثة'};
  });
}

/* ---------- solver ---------- */
function solve(C){
  const sc={};
  C.cast.forEach(s=>sc[s.id]={atScene:0,refuted:0,supported:0});
  C.evidence.forEach(e=>{
    if(!e.about||!sc[e.about])return;
    if(e.atScene===true)sc[e.about].atScene++;
    if(e.refutes===true)sc[e.about].refuted++;
    if(e.atScene===false)sc[e.about].supported++;
  });
  const candidates=C.cast.filter(s=>sc[s.id].atScene>0&&sc[s.id].refuted>0).map(s=>s.id);
  const unsupported=C.cast.filter(s=>s.id!==C.culprit&&sc[s.id].supported===0).map(s=>s.id);
  const overlinked=C.cast.filter(s=>s.id!==C.culprit&&sc[s.id].atScene>0).map(s=>s.id);
  return {candidates,sc,unsupported,overlinked};
}
function verify(C){
  const errs=[], s=solve(C);
  if(s.candidates.length!==1)errs.push('candidates='+s.candidates.length+' ['+s.candidates.join(',')+']');
  else if(s.candidates[0]!==C.culprit)errs.push('solver picked '+s.candidates[0]);
  if(s.unsupported.length)errs.push('no alibi proof: '+s.unsupported.join(','));
  if(s.overlinked.length)errs.push('innocent tied to scene: '+s.overlinked.join(','));
  const ids=new Set(C.evidence.map(e=>e.id));
  C.chain.forEach(ch=>{if(!ids.has(ch.ev))errs.push('chain refs missing '+ch.ev);});
  C.evidence.forEach(e=>{if(!e.title||!e.text)errs.push('empty '+e.id);});
  const c=C.cast.find(x=>x.id===C.culprit);
  if(c.k.alibi[2]===c.k.alibi[0])errs.push('culprit story does not shift');
  C.cast.filter(x=>x.id!==C.culprit).forEach(x=>{if(x.k.alibi[1]===x.k.alibi[2])errs.push('innocent shifts '+x.id);});
  if(/\{t\}|\{who\}|\{place\}/.test(JSON.stringify(C.evidence)))errs.push('unfilled placeholder');
  const v2=verifyLayer2(C); if(!v2.ok)errs.push('layer2: '+v2.errs.join(','));
  return {ok:errs.length===0,errs};
}

/* ---------- interrogation ---------- */
const HARD=['كداب','بتكدب','انت عملتها','اعترف','حرامي','حرامى','سرقت','قذر','هسجنك','بتخبي','بتخفى','وريني','هتفضحك'];
const SOFT=['لو سمحت','يا باشا','يا فندم','شكرا','متاسف','معلش','انا اسف','هدى نفسك','خد وقتك','فاهم','عايز اساعدك','لو تحب','معلش على الازعاج'];
function tone(q){const n=norm(q);let h=0,s=0;
  HARD.forEach(w=>{if(n.includes(norm(w)))h++;});SOFT.forEach(w=>{if(n.includes(norm(w)))s++;});
  return h>s?'hard':s>h?'soft':'plain';}
function matchTopic(q,C){
  const n=norm(q);let best='general',bestScore=0;
  D.topics.forEach(t=>{let sc=0;
    t.kw.forEach(k=>{const kn=norm(k);if(!kn)return;if(n.split(' ').includes(kn))sc+=3;else if(n.includes(kn))sc+=1;});
    if(sc>bestScore){bestScore=sc;best=t.id;}});
  const named=C.cast.filter(s=>n.includes(norm(s.name.split(' ')[0]))||(s.name.split(' ')[1]&&n.includes(norm(s.name.split(' ')[1]))));
  if(named.length&&bestScore<3)return {topic:'suspect',target:named[0].id};
  return {topic:bestScore>=2?best:'general',target:null};
}
const REFUSE=['مش هقول حاجة تاني. خلاص.','كلمني بأدب وبعدين نتكلم.','أنا مش مضطر أرد على الكلام ده.'];
const CONFUSED=['مش فاهم تقصد إيه بالظبط. اسألني على الوقت، أو على اللي ضاع، أو على اللي حصل.','الكلام ده واسع. اسألني حاجة محددة.','مش عارف أرد على ده، أنا ماليش في الكلام الكبير.'];
function newState(){return {pressure:{},hostility:{},log:[],unlocked:{},asked:0};}
function ask(C,charId,q,state){
  state=state||newState();
  const s=C.cast.find(x=>x.id===charId), t=tone(q), mt=matchTopic(q,C);
  state.asked++;
  const pk=charId+':'+mt.topic;
  state.pressure[pk]=(state.pressure[pk]||0)+1;
  const p=state.pressure[pk];
  state.hostility[charId]=Math.max(0,(state.hostility[charId]||0)+(t==='hard'?2:t==='soft'?-1:0));
  const host=state.hostility[charId];
  const out={text:'',topic:mt.topic,shift:false,hostility:host,unlock:null,voice:s.voice,charId};
  if(host>=4&&mt.topic!=='general'&&mt.topic!=='suspect'){
    out.text=REFUSE[state.asked%REFUSE.length];out.refused=true;
  } else if(mt.topic==='suspect'&&mt.target){
    const o=C.cast.find(x=>x.id===mt.target);
    out.text=o.name+'؟ '+(charId===C.culprit?'مش عارف، اسأله هو.':'شفت معاه حاجات عادية، مش أكتر.');
  } else {
    const arr=s.k[mt.topic]||s.k.general;
    const reg=s.reg||'baladi';
    const dm=D.discourse||{};
    const mk=(k)=>(dm[k]&&dm[k][reg])||'';
    let idx=Math.min(p-1,arr.length-1);
    if(mt.topic==='alibi'&&charId!==C.culprit)idx=Math.min(p-1,2);
    const isShift=mt.topic==='alibi'&&idx===2&&charId===C.culprit;
    if(mt.topic==='self'&&s.secretLine&&p>=2){out.text=s.secretLine;out.secret=true;}
    else if(mt.topic==='object'&&C.flavor==='missing'&&charId===C.culprit&&p>=1){out.text=arr[1];out.unlock=C.facts.slip;}
    else out.text=arr[idx];

    /* cornered: self-repair before conceding, then an oath (documented repair pattern) */
    if(isShift){
      const rep=(D.cornered||['استنى…'])[state.asked%(D.cornered||[0]).length].replace('{there}',s.claimThere||'');
      out.text=rep+' '+out.text+' '+(mk('oath')?mk('oath')+'.':'');
      out.shift=true;
    }
    /* evasion has strategies, not just silence */
    else if((mt.topic==='self'||mt.topic==='object'||mt.topic==='motive')&&(host>=2||p>=2)&&D.evasion&&D.evasion[reg]&&state.asked%2===0){
      const ev=D.evasion[reg];
      out.text=ev[state.asked%ev.length];
      out.evasive=true;
    }
    /* يعني where the speaker is composing an answer (stating/elaborating the point) */
    else if(mt.topic==='alibi'&&p===1&&!s.noHedge&&mk('hedge')&&state.asked%2===1&&(reg==='baladi'||reg==='kebir'||reg==='shababi')){
      out.text=mk('hedge')+' '+out.text;
    }
    /* كده as a vagueness marker when precision would cost them */
    else if(mt.topic==='object'&&charId===C.culprit&&p===1&&mk('vague')){
      out.text=out.text.replace(/\.$/,'')+'، '+mk('vague')+'.';
    }
    if(t==='soft'&&host<2&&!out.shift){const pre=(REG[s.reg]||REG.baladi).pre[state.asked%3];out.text=pre+out.text;}
    if(p===1&&s.flavor&&s.flavor.open&&!out.shift&&!out.evasive){out.text=out.text+' '+s.flavor.open[state.asked%s.flavor.open.length];}
    if(t==='hard'&&host>=2){const ad=(D.address&&D.address[reg])||['يا بيه'];out.text=ad[state.asked%ad.length]+'، '+out.text;}
  }
  if(!out.text)out.text=CONFUSED[state.asked%CONFUSED.length];
  state.log.push({charId,topic:mt.topic,text:out.text,ts:Date.now(),shift:out.shift});
  return out;
}

/* ---------- contradictions: a statement set against a document ---------- */
function compare(C,entry,evId){
  const e=C.evidence.find(x=>x.id===evId);
  if(!entry||!e)return {verdict:'none',text:'محتاج جملة وورقة.'};
  const s=C.cast.find(x=>x.id===entry.charId)||{name:'حد',g:'m'};
  if(entry.topic!=='alibi')return {verdict:'off',text:'الجملة دي مش عن مكانه في الوقت. قارن كلامه عن الساعة.'};
  if(e.about!==entry.charId)return {verdict:'unrelated',text:'الورقة دي مش عن '+s.name+'. مفيش حاجة تتقارن.'};
  if(e.atScene===true&&e.refutes)return {verdict:'contradiction',
    text:'كلامه: «'+entry.text+'» — والورقة: «'+e.text+'» الاتنين مش ممكن يكونوا صح في نفس الوقت. الورقة بتحطه جوه المكان في الدقيقة اللي هو بيقول إنه كان بعيد عنها.'};
  if(e.atScene===false)return {verdict:'consistent',
    text:'كلامه متساند: «'+e.text+'» — الورقة دي بتأكد إنه كان بعيد عن المكان في نفس الوقت.'};
  return {verdict:'related',text:'الورقة دي عن '+s.name+'، بس مش بتقول هو كان فين. مفيش تناقض ولا تأكيد.'};
}
function confront(C,charId,state){
  state=state||newState();
  const s=C.cast.find(x=>x.id===charId), isC=charId===C.culprit;
  let text;
  if(isC){
    text='استنى… مين قالك إني كنت جوه؟ … خلاص. أنا كنت هناك. بس أنا مش اللي خدت حاجة — أنا دخلت ولقيت المكان مفتوح، وخرجت.';
    state.hostility[charId]=(state.hostility[charId]||0)+1;
  } else {
    text=vf(s,'أيوه، أنا كنت هناك. وده مكتوب في الورقة اللي معايا، ومحدش قال عكسه. أنا مش فاهم إنت عايز توصل لإيه.','أيوه، أنا كنت هناك. وده مكتوب في الورقة اللي معايا، ومحدش قال عكسه. أنا مش فاهمة إنت عايز توصل لإيه.');
  }
  state.log.push({charId,topic:'confront',text,ts:Date.now(),shift:isC});
  return {text,shift:isC,voice:s.voice,charId};
}
/* ---------- flashback reconstruction ---------- */
function buildFlash(C,sid){
  const s=C.cast.find(x=>x.id===sid), isC=sid===C.culprit;
  const mine=C.evidence.filter(e=>e.about===sid);
  const atScene=mine.find(e=>e.atScene===true);
  const support=mine.find(e=>e.atScene===false);
  const physical=C.evidence.find(e=>e.kind==='trace'&&e.atScene===true);
  const missing=C.evidence.find(e=>e.kind==='absence');
  const doc=C.evidence.find(e=>e.kind==='doc'&&!e.about);
  const spots=[
    {x:50,y:13,label:'الساعة',detail:isC
      ? 'الساعة في المشهد '+C.timeLabel+'. '+s.name+' بيقول إنه كان '+s.claim+' الساعة '+s.claimTime+'، والساعة دي مش بتسيب مجال.'
      : 'الساعة '+C.timeLabel+'. الوقت اللي الكل متفق عليه.',
     ev:atScene?atScene.id:null},
    {x:84,y:58,label:'الباب',detail:isC
      ? (atScene?atScene.text:'الباب ده اللي دخل منه اللي عمل الحاجة.')
      : (support?support.text:'محدش شاف '+s.name+' يدخل من هنا، وكلامه متساند بحاجة تانية.'),
     ev:atScene?atScene.id:(support?support.id:null)},
    {x:40,y:70,label:missing?'اللي ناقص':physical?'الأثر':'الكاونتر',
     detail:missing?missing.text:physical?physical.text:(doc?doc.text:'مفيش حاجة غريبة هنا.'),
     ev:missing?missing.id:(physical?physical.id:(doc?doc.id:null))},
    {x:20,y:32,label:'الشباك',detail:doc?doc.text:'النور جايّ من هنا، واللي واقف جنبه بيبان.',
     ev:doc?doc.id:null}
  ].filter(x=>x.detail);
  const beats=[
    {p:0.00,text:'المشهد قبل الحادثة بدقيقتين. '+s.name+' بيقول: «أنا كنت '+s.claim+'».'},
    {p:0.34,text:'الساعة بتقرب من '+C.timeLabel+'. اللي في المكان بيتحرك، والباب بيتفتح ويقفل.'},
    {p:0.62,text:isC?'لحظة الحادثة. المشهد مش متطابق مع كلامه — بص على الساعة والباب.':'لحظة الحادثة. كلامه لسه واقف على رجليه.'},
    {p:1.00,text:isC?'الفرق بين اللي قاله واللي حصل هو الدليل. ثبّت اللي شفته.':'مفيش حاجة بتحطه جوه المكان في الدقيقة دي.'}
  ];
  return {name:s.name,role:s.role,isCulprit:isC,spots,beats,voice:s.voice};
}

const IQ={newState,ask,tone,matchTopic};

/* ---------- the second layer: who was behind it ---------- */
function buildLayer2(r,C){
  const innocents=C.cast.filter(x=>x.id!==C.culprit);
  const culprit=C.cast.find(x=>x.id===C.culprit);
  const turn=innocents.find(x=>x.id===C.turnId)||null;
  const inst=turn||innocents[r.int(0,innocents.length-1)];
  const kind=r.pick(['instigator','staged','cover','other_crime','planted']);
  const channel=r.pick(['مكالمة','رسالة واتساب','رسالة صوتية']);
  const mins=r.int(8,25);
  const evs=[];
  const mk=(o)=>{evs.push(Object.assign({id:'L'+(evs.length+1)},o));return evs[evs.length-1];};
  if(kind==='instigator'){
    mk({title:'سجل اتصالات',text:'سجل موبايل '+culprit.name+' فيه '+channel+' مع '+inst.name+' قبل الحادثة بـ'+ar(mins)+' دقيقة، مدتها أربع دقايق، ومفيش بينهم أي كلام في السجل قبل كده.'});
    mk({title:'مين كان عارف',text:'موعد استلام الإيراد مكانش مكتوب في أي ورقة ظاهرة. اللي كان عارفه: '+C.complainant+' و'+inst.name+' بس — لأن '+inst.name+' '+vf(inst,'هو اللي بيستلم','هي اللي بتستلم')+' الإيراد يوم '+r.pick(['الخميس','الجمعة','السبت'])+'.'});
  } else if(kind==='staged'){
    mk({title:'اللي ضاع أصلاً',text:'دفتر المكان بيقول إن اللي اتكتب في المحضر مش هو اللي ضاع. اللي ضاع كان '+r.pick(['مبلغ أكبر بكتير','حاجة تانية خالص: أوراق مش فلوس'])+'، والحكاية مش سرقة عادية.'});
    mk({title:'اللي رتّب الحكاية',text:inst.name+' '+vf(inst,'هو اللي كتب','هي اللي كتبت')+' المحضر بخط '+vf(inst,'إيده','إيديها')+'، و'+vf(inst,'هو الوحيد','هي الوحيدة')+' اللي '+vf(inst,'كان قاعد','كانت قاعدة')+' مع '+C.complainant+' قبل البلاغ بنص ساعة، والورق فيه تصحيح بخط '+vf(inst,'إيده','إيديها')+' على الرقم.'});
  } else if(kind==='cover'){
    mk({title:'البلاغ مش متطابق',text:'المحضر مكتوب إنها سرقة، بس مفيش كسر في الباب ولا بعثرة في المكان، والحاجة اللي ضاعت هي الوحيدة اللي اتلمست. اللي دخل كان عارف هو رايح فين، ومتأخرش. والبلاغ نفسه اتكتب بعد الحادثة بساعة كاملة.'});
    mk({title:'اللي كان قبل الحادثة',text:'في دفتر المكان حاجة أقدم من البلاغ: قبل الحادثة بيومين، '+inst.name+' '+vf(inst,'وقّع','وقّعت')+' على إقرار إن اللي ضاع موجود وفي مكانه، والفاتورة اللي تحت الإقرار بتقول إنه اتصرف قبل التاريخ ده بأسبوع. يعني اللي ضاع كان مش موجود أصلاً — والبلاغ اتكتب عشان يفسّر غيابه.'});
  } else if(kind==='other_crime'){
    mk({title:'حاجة ملهاش تفسير',text:'في المحضر حاجتين مش مذكورين خالص: باب الأوضة الداخلية مقفول من جوه، وورقة مقطوعة من نصها من دفتر المكان. الحادثة اللي في المحضر مش هي كل اللي حصل الساعة دي.'});
    const tail=r.chance(.5)
      ?'الورقة المقطوعة كانت إيصال استلام مبلغ، والنسخة التانية منه لسه في الدفتر عند رقم تاني. يعني اللي حصل جوه الأوضة مش سرقة: حد شال الإيصال عشان ميبقاش في دليل إن الفلوس وصلت.'
      :'الورقة المقطوعة كانت صفحة توقيع على قرار، والنسخة اللي في الملف عليها توقيع مختلف. يعني اللي حصل جوه الأوضة مش سرقة: حد شال الصفحة الأصلية عشان القرار يبان بقرار تاني.';
    mk({title:'الورقة المقطوعة',text:inst.name+' '+vf(inst,'هو','هي')+' اللي '+vf(inst,'كان','كانت')+' مسؤول عن الدفتر يوم الحادثة، و'+vf(inst,'هو الوحيد','هي الوحيدة')+' اللي معاه مفتاح الأوضة الداخلية. '+tail});
  } else {
    mk({title:'دليل زيادة',text:'ورقة من دفتر المكان اتلقت في جيب '+culprit.name+' وقفلت القضية بسرعة زيادة: الورقة مش من الدفتر — نفس النوع بس الخط مختلف، والتاريخ مكتوب بقلم مش موجود في المكان أصلاً. اللي حطها كان عايز الملف يتقفل قبل ما حد يسأل.'});
    mk({title:'مين كان بيدخل الأوضة',text:inst.name+' '+vf(inst,'هو','هي')+' اللي '+vf(inst,'كان قاعد','كانت قاعدة')+' على الدفتر يوم الحادثة، و'+vf(inst,'هو الوحيد اللي دخل','هي الوحيدة اللي دخلت')+' الأوضة بعد ما الكل مشي. والورقة الأصلية اللي اتشالت من الدفتر لسه موجودة عند رقم مختلف وبتاريخ تاني — يعني اللي في الجيب مش منها.'});
  }
  const closing={
    instigator:'يعني اللي مسكته مش لوحده — اللي وراه '+inst.name+'.',
    staged:'يعني اللي مسكته مش لوحده — اللي وراه '+inst.name+'.',
    cover:'يعني السرقة حقيقية، بس البلاغ نفسه جريمة تانية: حد كان عايز غياب الحاجة يبان سرقة، والسرقة جت في وقته.',
    other_crime:'يعني اللي في المحضر مش الحكاية كلها — جريمة تانية حصلت في نفس الأوضة، والسرقة جت تغطيها.',
    planted:'يعني الفاعل عمل الحاجة، بس في حد لفّق عليه دليل عشان يتقفل الملف بسرعة — والدليل نفسه جريمة.'
  };
  const chain=[
    {text:'اللي بانت خلصت: '+culprit.name+' هو اللي مدّ إيده.'},
    {text:evs[0].text},
    {text:evs[1].text},
    {text:closing[kind]}
  ];
  const T=(m,f)=>turn.g==='m'?m:f;
  const why=turn?(turn.stance==='helped'
    ? turn.name+' '+T('مكانش عايز يخون اللي وقف معاه، بس كان عليه هو شخصيًا حاجة في الورق، ولما حسّ إنها هتبان سبق الكل ولفّق الحكاية عشان يبقى هو أول واحد قال «أنا قلت لكم». مش شر من غير سبب — خوف إنه يبان هو المتهم.',
                     'مكانتش عايزة تخون اللي وقف معاها، بس كان عليها هي شخصيًا حاجة في الورق، ولما حسّت إنها هتبان سبقت الكل ولفّقت الحكاية عشان تبقى هي أول واحدة قالت «أنا قلت لكم». مش شر من غير سبب — خوف إنها تبان هي المتهمة.')
    : turn.name+' '+T('اتقفل عليه ملف قبل كده وهو مكانش عملها، ومحدش رجّعله اسمه ولا اعتذرله. المرة دي قرر إنه مش هيستنى عدل من حد، فرتّب الحكاية من الأول عشان يبان هو أول واحد عرف — وجوّه، ده كان انتقامه الوحيد من اللي سابوه.',
                     'اتقفل عليها ملف قبل كده وهي مكانتش عملتها، ومحدش رجّعلها اسمها ولا اعتذرلها. المرة دي قررت إنها مش هتستنى عدل من حد، فرتّبت الحكاية من الأول عشان تبان هي أول واحدة عرفت — وجوّاها، ده كان انتقامها الوحيد من اللي سابوها.')):null;
  const Q={
    instigator:'مين اللي حرّضه؟',
    staged:'مين اللي رتّب الحكاية؟',
    cover:'مين اللي البلاغ بيغطي عليه؟',
    other_crime:'مين اللي كان عايز الإيصال يختفي؟',
    planted:'مين اللي حط الدليل الزيادة؟'
  };
  const LEAD={
    instigator:'اللي مسكته مدّ إيده، بس حد عرّفه إمتى وإزاي. القضية لسه مفتوحة على اللي وراه.',
    staged:'اللي مسكته عمل الحاجة، بس اللي ضاع مش زي ما اتكتب في المحضر. في حد رتّب الحكاية من الأول.',
    cover:'اللي مسكته سرق فعلاً. بس البلاغ اللي في إيدك مش عن السرقة — هو عن حاجة تانية حصلت قبلها، والسرقة جت تغطيها.',
    other_crime:'اللي مسكته عمل الحاجة اللي في المحضر. بس في حاجتين في المكان ملهومش تفسير، والمحضر مش بيقول حاجة عنهم.',
    planted:'اللي مسكته عمل الحاجة. بس الدليل اللي ضده مش من المكان — حد حب يقرّبله الحبل.'
  };
  return {kind,answer:inst.id,candidates:innocents.map(x=>x.id),evidence:evs,chain,why,
    question:Q[kind],lead:LEAD[kind]};
}
function verifyLayer2(C){
  const errs=[];
  if(!C.layer2)return {ok:false,errs:['no layer2']};
  const named=new Set();
  C.layer2.evidence.forEach(e=>{
    C.cast.forEach(c=>{if(c.id!==C.culprit&&e.text.includes(c.name))named.add(c.id);});
    if(!e.title||!e.text)errs.push('empty layer2 evidence');
  });
  if(named.size!==1)errs.push('layer2 names '+named.size+' innocents');
  else if([...named][0]!==C.layer2.answer)errs.push('layer2 answer mismatch');
  if(C.layer2.answer===C.culprit)errs.push('layer2 answer is the culprit');
  if(C.turnId){
    if(C.turnId===C.culprit)errs.push('turn person is the culprit');
    if(C.layer2.answer!==C.turnId)errs.push('turn person not the layer2 answer');
    if(!C.layer2.why)errs.push('turn person without a reason');
  }
  if(['instigator','staged','cover','other_crime','planted'].indexOf(C.layer2.kind)<0)errs.push('bad layer2 kind');
  return {ok:errs.length===0,errs};
}

root.ENGINE={buildCase,solve,verify,verifyLayer2,norm,ar,clock,newState,ask,tone,matchTopic,REG,buildFlash,compare,confront};
if(typeof module!=='undefined')module.exports=root.ENGINE;
})(typeof globalThis!=='undefined'?globalThis:this);
