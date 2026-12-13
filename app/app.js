/* مصحف جزء عم للأطفال */
const TAJWEED = {
  ham_wasl:["همزة الوصل","تُكتب ولا تُنطق عند الوصل بما قبلها","#999"],
  slnt:["حرف لا يُنطق","حرف مكتوب لكنه لا يُلفظ","#999"],
  laam_shamsiyah:["لام شمسية","لام «ال» لا تُنطق ويُشدَّد الحرف بعدها","#999"],
  madda_normal:["مد طبيعي (حركتان)","نمدّ الصوت حركتين فقط","#c06a00"],
  madda_permissible:["مد جائز (٢ أو ٤ أو ٦)","مد عارض للسكون أو مد منفصل: يجوز مدّه بمقادير مختلفة","#e07b00"],
  madda_necessary:["مد لازم (٦ حركات)","نمدّ الصوت ست حركات","#b00020"],
  madda_obligatory:["مد واجب متصل (٤–٥)","همزة بعد حرف المد في نفس الكلمة: نمدّ ٤ أو ٥ حركات","#b00020"],
  qalaqah:["قلقلة","نُحدث نبرة قوية عند نطق (ق ط ب ج د) الساكنة","#0077cc"],
  ikhfa_shafawi:["إخفاء شفوي","ميم ساكنة بعدها باء: نُخفيها مع غنة","#9c27b0"],
  ikhfa:["إخفاء","نون ساكنة أو تنوين قبل أحد حروف الإخفاء: نُخفيها مع غنة","#9c27b0"],
  idgham_shafawi:["إدغام شفوي","ميم ساكنة بعدها ميم: ندغمها مع غنة","#2a7f2a"],
  idgham_ghunnah:["إدغام بغنة","نون ساكنة أو تنوين قبل (ي ن م و): ندغم مع غنة","#2a7f2a"],
  idgham_wo_ghunnah:["إدغام بلا غنة","نون ساكنة أو تنوين قبل (ل ر): ندغم بلا غنة","#2a7f2a"],
  idgham_mutajanisayn:["إدغام متجانسين","حرفان متفقان في المخرج: يُدغم الأول في الثاني","#2a7f2a"],
  idgham_mutaqaribain:["إدغام متقاربين","حرفان متقاربان في المخرج والصفة: يُدغم الأول في الثاني","#2a7f2a"],
  iqlab:["إقلاب","نون ساكنة أو تنوين قبل الباء: تُقلب ميماً مخفاة مع غنة","#00a0a0"],
  ghunnah:["غنّة (حركتان)","صوت يخرج من الأنف في النون والميم المشددتين","#ff2d8a"]
};

const $ = s => document.querySelector(s);
const app = $("#app");
const BUNDLED_AUDIO = () => window.BUNDLED || {};
const defaultReciter = () => {
  const saved = localStorage.getItem("reciter");
  if (saved && RECITERS.some(r => r.folder === saved)) return saved;
  const b = BUNDLED_AUDIO();
  return (RECITERS.find(r => b[r.folder]) || RECITERS[0]).folder;
};
let state = { surah:null, reciter: defaultReciter(), tajweed: localStorage.getItem("tj")!=="0", hide:"none", repeat:1 };
let audio = new Audio();
let playingKey = null, queue = [];
const mem = JSON.parse(localStorage.getItem("mem") || "{}");
const saveMem = () => localStorage.setItem("mem", JSON.stringify(mem));
const pad = (n,l=3) => String(n).padStart(l,"0");
const AR = n => String(n).replace(/\d/g,d=>"٠١٢٣٤٥٦٧٨٩"[d]);

document.body.classList.toggle("tj", state.tajweed);

/* ---------- تقسيم الكلمات مع الحفاظ على ألوان التجويد ---------- */
function tokenizeTajweed(html){
  html = html.replace(/<span class=end>.*?<\/span>/g,"").trim();
  const words = []; let cur = ""; let open = null;
  const re = /<tajweed class=([\w]+)>|<\/tajweed>|\s+|[^<\s]+/g; let m;
  while((m = re.exec(html))){
    const t = m[0];
    if(m[1]){ open = m[1]; cur += t; }
    else if(t === "</tajweed>"){ open = null; cur += t; }
    else if(/^\s+$/.test(t)){
      if(open) cur += "</tajweed>";
      if(cur) words.push(cur);
      cur = open ? `<tajweed class=${open}>` : "";
    } else cur += t;
  }
  if(cur) words.push(cur);
  return words.filter(w => /[\u0621-\u064A\u0671]/.test(w.replace(/<[^>]+>/g,"")));
}
const strip = h => h.replace(/<[^>]+>/g,"");

/* ---------- تطبيع النص ---------- */
const MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u08D3-\u08FF]/g;
const DIAC = /[\u064B-\u0652]/;
function baseForm(w, strict){
  w = w.replace(MARKS,"").replace(/[ٱأإآ]/g,"ا");
  if(!strict) w = w.replace(/ة/g,"ه").replace(/ى/g,"ي").replace(/ؤ/g,"و").replace(/ئ/g,"ي").replace(/ء/g,"");
  return w;
}
// صيغة مع التشكيل: نُبقي الحركات والشدة والتنوين ونحذف الرموز القرآنية الصغيرة والسكون
function voweled(w){
  return w.replace(/[\u0610-\u061A\u0653-\u065F\u0670\u06D6-\u06ED\u0640\u0652\u08D3-\u08FF]/g,"").replace(/[ٱأإآ]/g,"ا")
    .replace(/\u064B\u0627/g,"\u064B").replace(/\u0627\u064B/g,"\u064B")
    .replace(/(\u0651)([\u064B-\u0650])/g,"$2$1").replace(/(\u064E|\u064F|\u0650|\u064B|\u064C|\u064D)(\u0651)/g,"$2$1");
}
function lev(a,b){
  const m=a.length,n=b.length; if(!m) return n; if(!n) return m;
  let p=Array.from({length:n+1},(_,i)=>i);
  for(let i=1;i<=m;i++){ const c=[i]; for(let j=1;j<=n;j++) c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1)); p=c; }
  return p[n];
}

/* ---------- مقارنة الكلمات (محاذاة) ---------- */
// exp, got: مصفوفات نصوص مطبَّعة. تُرجع عمليات
function align(exp, got){
  const n=exp.length,m=got.length;
  const cost=(a,b)=>a===b?0:(lev(a,b)<=Math.max(1,Math.floor(Math.max(a.length,b.length)/3))?1:2);
  const D=Array.from({length:n+1},()=>Array(m+1).fill(0));
  for(let i=1;i<=n;i++) D[i][0]=i*1.5; for(let j=1;j<=m;j++) D[0][j]=j*1.5;
  for(let i=1;i<=n;i++) for(let j=1;j<=m;j++)
    D[i][j]=Math.min(D[i-1][j]+1.5, D[i][j-1]+1.5, D[i-1][j-1]+cost(exp[i-1],got[j-1]));
  const ops=[]; let i=n,j=m;
  while(i>0||j>0){
    if(i>0&&j>0&&D[i][j]===D[i-1][j-1]+cost(exp[i-1],got[j-1])){
      const c=cost(exp[i-1],got[j-1]);
      ops.push({t:c===0?"ok":(c===1?"near":"wrong"),i:i-1,g:got[j-1]}); i--;j--;
    } else if(i>0&&D[i][j]===D[i-1][j]+1.5){ ops.push({t:"miss",i:i-1}); i--; }
    else { ops.push({t:"extra",g:got[j-1]}); j--; }
  }
  return ops.reverse();
}

/* ---------- الصفحات ---------- */
function home(){
  state.surah=null; stopAudio(); closeSheet();
  if(location.hash) location.hash="";
  const card=s=>{ const done=s.ayat.filter(a=>mem[s.id+":"+a.n]).length;
    return `<div class="surah" onclick="openSurah(${s.id})"><span class="num">${AR(s.id)}</span><div class="nm">${s.name}</div><small>${AR(s.count)} آيات · ${s.type==="makkah"?"مكية":"مدنية"}</small>${done?`<br><small>⭐ حفظت ${AR(done)} من ${AR(s.count)}</small>`:""}</div>`; };
  const sec=(title,list)=>`<h2>${title}</h2><div class="grid">${list.map(card).join("")}</div>`;
  app.innerHTML = sec("جزء عمّ 🌟 (من النبأ إلى الناس)",QURAN.filter(s=>s.id>=78)) + sec("جزء تبارك 🌙 (من الملك إلى المرسلات)",QURAN.filter(s=>s.id<78));
}
function openSurah(id){
  stopAudio(); closeSheet();
  const s = QURAN.find(x=>x.id===id); state.surah=s; state.hide="none";
  location.hash = "s"+id;
  s.words = s.ayat.map(a=>{
    const tj = tokenizeTajweed(a.tajweed);
    const hasL = x => /[\u0621-\u064A\u0671]/.test(x);
    let im = a.imlaei.trim().split(/\s+/).filter(hasL);
    const um = a.uthmani.trim().split(/\s+/).filter(hasL);
    if(im.length!==tj.length) im = tj.map(strip); // اختلاف تقسيم الكلمات: نعتمد الرسم العثماني
    return {tj, im, um};
  });
  const bnd = BUNDLED_AUDIO();
  const recOpts = RECITERS.map(r=>`<option value="${r.folder}" ${r.folder===state.reciter?"selected":""}>${r.name}${bnd[r.folder]?" (بدون إنترنت)":""}</option>`).join("");
  let h = `<div class="toolbar">
    <button onclick="home()">⬅ السور</button>
    <select onchange="setReciter(this.value)" title="القارئ">${recOpts}</select>
    <button class="primary" onclick="playSurah()">▶ تشغيل السورة</button>
    <button onclick="stopAudio()">⏹</button>
    <select onchange="state.repeat=+this.value" title="تكرار الآية"><option value="1">🔁 ×١</option><option value="3">🔁 ×٣</option><option value="5">🔁 ×٥</option><option value="10">🔁 ×١٠</option></select>
    <select onchange="setHide(this.value)" title="الحفظ"><option value="none">🙈 إظهار الكل</option><option value="some">إخفاء بعض الكلمات</option><option value="all">إخفاء كل الكلمات</option></select>
    <label><input type="checkbox" ${state.tajweed?"checked":""} onchange="toggleTj(this.checked)"> 🎨 التجويد</label>
    <button onclick="fontSize(-1)">أ−</button><button onclick="fontSize(1)">أ+</button>
    <button onclick="toggleNight()">🌙</button>
    <button class="warn" onclick="surahTest()">🎤 تسميع السورة</button>
  </div>
  <div id="surahTest"></div><div id="kidsChip"></div>
  <div class="mushaf"><div class="page">
    <div class="frame-in">
      <div class="banner"><span class="orn">❁</span><span class="sname">سورة ${s.name}</span><span class="orn">❁</span>
        <div class="sinfo">${s.type==="makkah"?"مكية":"مدنية"} · ${AR(s.count)} آيات</div></div>
      <div class="bism">بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ</div>
      <div class="flow">`;
  s.ayat.forEach(a=>{ h += `<span class="ay${mem[s.id+":"+a.n]?" memo":""}" id="a${a.n}" onclick="selectAyah(${a.n})"><span id="t${a.n}"></span></span> `; });
  h += `</div><div class="legend">${legendHtml()}</div></div></div></div>
  <div id="sheet" class="sheet"></div>`;
  app.innerHTML = h; s.ayat.forEach(a=>renderAyah(a.n)); window.scrollTo(0,0);
}
function fontSize(d){ const v=Math.min(3.2,Math.max(1.4,(+localStorage.getItem("fs")||2.1)+d*0.2)); localStorage.setItem("fs",v); document.documentElement.style.setProperty("--fs",v+"rem"); }
function toggleNight(){ const v=!document.body.classList.contains("night"); document.body.classList.toggle("night",v); localStorage.setItem("night",v?"1":"0"); }
document.body.classList.toggle("night",localStorage.getItem("night")==="1");
document.documentElement.style.setProperty("--fs",(localStorage.getItem("fs")||2.1)+"rem");

function selectAyah(n){
  const s=state.surah; if(!s) return;
  document.querySelectorAll(".ay.sel").forEach(e=>e.classList.remove("sel"));
  $("#a"+n).classList.add("sel"); state.sel=n;
  $("#sheet").innerHTML=`<div class="sheet-in"><div class="sheet-head"><b>سورة ${s.name} — الآية ${AR(n)}</b><button onclick="closeSheet()">✕</button></div>
    <div class="actions">
      <button onclick="playAyah(${n})">▶ استمع</button>
      <button class="primary" onclick="listenTest(${n})">🎤 سمّع</button>
      <button onclick="typeTest(${n})">⌨ اكتب من حفظك</button>
      <button onclick="showRules(${n})">🎨 أحكام التجويد</button>
      <button onclick="toggleMem(${n})" id="m${n}">${mem[s.id+":"+n]?"⭐ حفظتها":"☆ علّمها محفوظة"}</button>
    </div><div id="p${n}"></div></div>`;
  $("#sheet").classList.add("open");
}
function closeSheet(){ const sh=$("#sheet"); if(sh){ sh.classList.remove("open"); sh.innerHTML=""; } document.querySelectorAll(".ay.sel").forEach(e=>e.classList.remove("sel")); }

function legendHtml(){
  const seen = {};
  return Object.entries(TAJWEED).filter(([k,v])=>!seen[v[0]]&&(seen[v[0]]=1)).map(([k,v])=>`<span class="chip" style="background:${v[2]}">${v[0]}</span>`).join("");
}

function renderAyah(n, marks){
  const s=state.surah, w=s.words[n-1];
  let h="";
  w.tj.forEach((t,i)=>{
    let cls="w", hid="";
    if(marks&&marks[i]) cls+=" "+marks[i];
    else if(state.hide==="all"||(state.hide==="some"&&hashHide(s.id,n,i))) cls+=" hidden";
    h+=`<span class="${cls}" data-i="${i}" onclick="this.classList.remove('hidden')">${t}</span> `;
  });
  h+=`<span class="num-badge">${AR(n)}</span>`;
  $("#t"+n).innerHTML=h;
}
function hashHide(sid,n,i){ return ((sid*31+n*17+i*13+ (state.seed||0))%10)<4; }
function setHide(v){ state.hide=v; state.seed=Math.floor(Math.random()*10); state.surah.ayat.forEach(a=>renderAyah(a.n)); }
function toggleTj(v){ state.tajweed=v; localStorage.setItem("tj",v?"1":"0"); document.body.classList.toggle("tj",v); }
function toggleMem(n){ const k=state.surah.id+":"+n; mem[k]=!mem[k]; saveMem(); $("#m"+n).textContent=mem[k]?"⭐ حفظتها":"☆ علّمها محفوظة"; $("#a"+n).classList.toggle("memo",!!mem[k]); }

/* ---------- أحكام التجويد في الآية ---------- */
function showRules(n){
  const a=state.surah.ayat[n-1]; const found={};
  [...a.tajweed.matchAll(/<tajweed class=(\w+)>(.*?)<\/tajweed>/g)].forEach(m=>{ (found[m[1]] ||= []).push(m[2]); });
  const el=$("#p"+n);
  const items=Object.entries(found).map(([k,ex])=>{ const r=TAJWEED[k]||[k,"",""]; return `<div class="err-item"><span class="chip" style="background:${r[2]||"#666"}">${r[0]}</span> ${r[1]} <small>(×${AR(ex.length)})</small></div>`; }).join("");
  el.innerHTML=`<div class="panel"><b>أحكام التجويد في هذه الآية:</b>${items||"<div>لا توجد أحكام ملوّنة.</div>"}<div><small>💡 استمع للقارئ وكرّر خلفه لتتقن النطق.</small></div></div>`;
}

/* ---------- الصوت: مشغّلان متتاليان بتحميل مسبق لإلغاء الوقفة بين الآيات ---------- */
const players=[new Audio(),new Audio()]; players.forEach(p=>p.preload="auto");
let cur=0, active=null, ticker=null, gen=0;
function setReciter(f){ state.reciter=f; localStorage.setItem("reciter",f); players.forEach(p=>p._url=null); }
function audioUrl(sid,n){ if(BUNDLED_AUDIO()[state.reciter]) return `audio/${state.reciter}/${pad(sid)}${pad(n)}.mp3`; return `https://everyayah.com/data/${state.reciter}/${pad(sid)}${pad(n)}.mp3`; }
function clearPlaying(){ document.querySelectorAll(".ay.playing,.bism.playing").forEach(e=>e.classList.remove("playing")); }
function stopAudio(){ gen++; kidsStop(); queue=[]; clearInterval(ticker); ticker=null; active=null; players.forEach(p=>{ p.pause(); p.onended=null; }); clearPlaying(); }
function playAyah(n,count){ stopAudio(); if(isKids()) return kidsPlay(n,true); queue=Array(count||state.repeat).fill(n); startItem(); }
function playSurah(){ stopAudio(); if(isKids()) return kidsPlay(1,false); queue=[]; state.surah.ayat.forEach(a=>{ for(let i=0;i<state.repeat;i++) queue.push(a.n); }); startItem(); }
function preload(){
  if(!queue.length) return; const q=players[1-cur], u=audioUrl(state.surah.id,queue[0]);
  if(q._url!==u){ q.src=u; q._url=u; q.load(); }
}
function startItem(){
  clearPlaying();
  if(!queue.length){ clearInterval(ticker); ticker=null; active=null; return; }
  const n=queue.shift(), p=players[cur], url=audioUrl(state.surah.id,n), my=gen;
  if(p._url!==url){ p.src=url; p._url=url; }
  try{ p.currentTime=0; }catch(e){}
  const el=$("#a"+n); if(el){ el.classList.add("playing"); const r=el.getBoundingClientRect(); if(r.top<80||r.bottom>innerHeight-200) el.scrollIntoView({behavior:"smooth",block:"center"}); }
  p._fired=false; active=p;
  const advance=()=>{ if(my!==gen||p._fired) return; p._fired=true; cur=1-cur; startItem(); };
  p.onended=advance; p._advance=advance;
  p.onerror=()=>{ alert("تعذّر تحميل الصوت. تأكد من اتصال الإنترنت أو جرّب قارئاً آخر."); };
  p.play().catch(()=>{});
  preload();
  clearInterval(ticker);
  // نبدأ الآية التالية قبل نهاية الحالية بقليل حتى لا يحدث انقطاع
  ticker=setInterval(()=>{ if(active&&!active._fired&&active.duration&&active.duration-active.currentTime<0.18) active._advance(); },25);
}

/* ---------- تقرير الأخطاء ---------- */
function report(expWordsDisp, ops, expNorm, labelFn){
  let ok=0, errs=[]; const marks={};
  ops.forEach(o=>{
    if(o.t==="ok"){ ok++; marks[o.i]="ok"; }
    else if(o.t==="near"||o.t==="wrong"){ marks[o.i]="bad"; errs.push(labelFn(o)); }
    else if(o.t==="miss"){ marks[o.i]="miss"; errs.push({kind:"نسيان كلمة",cls:"s",exp:expWordsDisp[o.i],got:"—",tip:"كلمة سقطت منك، أعد الآية مع الاستماع"+rulesHtml(expWordsDisp[o.i])}); }
    else if(o.t==="extra"){ errs.push({kind:"كلمة زائدة",cls:"",exp:"—",got:o.g,tip:"قلتَ كلمة ليست في الآية"}); }
  });
  const rs={}; ops.forEach(o=>{ if(o.t!=="ok"&&o.t!=="extra") wordRules(expWordsDisp[o.i]).forEach(x=>rs[x[0]]=x); });
  return {ok,errs,marks,total:expWordsDisp.length,review:Object.values(rs)};
}
function errHtml(r){
  const pct=Math.round(r.ok/r.total*100);
  const emoji=pct===100?"🏆 ما شاء الله! ممتاز":pct>=80?"👏 جيد جداً":pct>=50?"💪 جيد، حاول مرة أخرى":"📖 استمع جيداً ثم أعد المحاولة";
  return `<div class="panel ${r.errs.length?"err":""}"><div class="score">${emoji} — ${AR(r.ok)} من ${AR(r.total)} كلمة صحيحة (${AR(pct)}٪)</div>`+
    r.errs.map(e=>`<div class="err-item"><span class="tag ${e.cls||""}">${e.kind}</span> الصحيح: <b>${e.exp}</b> ← قلتَ/كتبتَ: <b>${e.got}</b>${e.tip?`<br><small>💡 ${e.tip}</small>`:""}</div>`).join("")+(r.review&&r.review.length?`<div class="err-item"><b>📚 راجع هذه الأحكام (وردت في كلماتك الخاطئة):</b><br>${r.review.map(x=>`<span class="chip" style="background:${x[2]}">${x[0]}</span> <small>${x[1]}</small>`).join("<br>")}</div>`:"")+`</div>`;
}

/* ---------- التسميع بالصوت ---------- */
let rec=null;
// داخل تطبيق Android (Capacitor) نستخدم إضافة التعرف على الكلام الأصلية لأن WebView لا يدعم SpeechRecognition
function nativeRec(P,onResult,onEnd,continuous){
  let text="", stopped=false, err=null;
  const obj={stop(){ stopped=true; try{ P.stop(); }catch(e){} }};
  (async()=>{
    try{
      const av=await P.available();
      if(!av||!av.available){ err="خدمة التعرف على الصوت غير متوفرة على هذا الجهاز"; }
      else {
        const pr=await P.requestPermissions();
        if(pr.speechRecognition!=="granted"){ err="not-allowed"; }
        else do{
          const r=await P.start({language:"ar-SA",maxResults:1,partialResults:false,popup:false});
          if(r&&r.matches&&r.matches[0]) text+=" "+r.matches[0];
        }while(continuous&&!stopped);
      }
    }catch(e){ err=String((e&&e.message)||e); }
    onResult(text.trim()); if(onEnd) onEnd(err&&!/no.?speech|no match|didn't understand|cancel/i.test(err)?err:undefined);
  })();
  return obj;
}
function startRec(onResult, onEnd, continuous){
  const NP=window.Capacitor?.isNativePlatform?.()&&window.Capacitor.Plugins?.SpeechRecognition;
  if(NP) return nativeRec(NP,onResult,onEnd,continuous);
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){ alert("المتصفح لا يدعم التعرف على الصوت. استخدم Chrome أو Edge، أو جرّب «اكتب من حفظك»."); return null; }
  const r=new SR(); r.lang="ar-SA"; r.continuous=!!continuous; r.interimResults=false; r.maxAlternatives=1;
  let text="";
  r.onresult=e=>{ for(let i=e.resultIndex;i<e.results.length;i++) if(e.results[i].isFinal) text+=" "+e.results[i][0].transcript; };
  r.onerror=e=>{ onEnd&&onEnd(e.error); };
  r.onend=()=>{ onResult(text.trim()); onEnd&&onEnd(); };
  r.start(); return r;
}
// حروف يكثر الخلط بينها في المخارج والصفات
const CONFUSE = [["ص","س","الصاد حرف إطباق وتفخيم، والسين مرقّقة"],["ض","د","الضاد تخرج من حافة اللسان وهي مفخّمة"],["ط","ت","الطاء مفخّمة مطبقة مقلقلة، والتاء مرقّقة"],["ظ","ز","الظاء من طرف اللسان مع الثنايا العليا مفخّمة"],["ظ","ذ","الظاء مفخّمة والذال مرقّقة"],["ث","س","الثاء يخرج طرف اللسان بين الثنايا"],["ث","ف","الثاء من اللسان والفاء من الشفة"],["ق","ك","القاف من أقصى اللسان مفخّمة ومقلقلة"],["ح","ه","الحاء من وسط الحلق والهاء من أقصاه"],["ع","ء","العين من وسط الحلق وفيها جهر"],["غ","خ","الغين مجهورة والخاء مهموسة"],["ذ","ز","الذال من اللسان والزاي من طرفه مع صفير"],["ك","ق","الكاف مرقّقة والقاف مفخّمة"]];
function wordRules(html){
  const seen={}; [...html.matchAll(/<tajweed class=(\w+)>/g)].forEach(m=>seen[m[1]]=1);
  return Object.keys(seen).map(k=>TAJWEED[k]).filter(Boolean);
}
function rulesHtml(html){
  const r=wordRules(html); if(!r.length) return "";
  return "<br>🎨 أحكام التجويد في هذه الكلمة: "+r.map(x=>`<span class="chip" style="background:${x[2]}">${x[0]}</span>`).join("")+" — راجعها وتأكد من نطقها.";
}
function confusionTip(exp,got){
  const a=[...baseForm(exp,true)], b=[...got];
  if(a.length===b.length){
    const d=a.map((c,i)=>[c,b[i]]).filter(([x,y])=>x!==y);
    if(d.length===1){ const [x,y]=d[0];
      const c=CONFUSE.find(t=>(t[0]===x&&t[1]===y)||(t[0]===y&&t[1]===x));
      if(c) return `⚠ خلط بين (${x}) و(${y}) — خطأ في مخرج/صفة الحرف: ${c[2]}.`; }
  }
  return "";
}
function micLabelsErr(o,expDisp){
  const exp=expDisp[o.i];
  const conf=confusionTip(strip(exp),o.g);
  return {kind: conf?"خطأ في مخرج/صفة الحرف":(o.t==="near"?"خطأ في حرف/إملاء":"كلمة مختلفة"),cls:conf?"g":(o.t==="near"?"s":""),exp:strip(exp),got:o.g,
    tip: (conf||(o.t==="near"?"الكلمة قريبة جداً؛ انتبه للحرف الذي اختلف":"تأكد من الكلمة الصحيحة واستمع للقارئ"))+rulesHtml(exp)};
}
function listenTest(n){
  stopAudio(); const el=$("#p"+n); const w=state.surah.words[n-1];
  el.innerHTML=`<div class="panel">🎙 أسمعك... اقرأ الآية ثم توقف.</div>`;
  const exp=w.im.map(x=>baseForm(x,false));
  if(rec) try{rec.stop()}catch(e){}
  rec=startRec(text=>{
    if(!text){ el.innerHTML=`<div class="panel err">لم أسمع شيئاً، حاول مرة أخرى 🎤</div>`; return; }
    const got=text.split(/\s+/).map(x=>baseForm(x,false)).filter(Boolean);
    const ops=align(exp,got);
    const r=report(w.tj,ops,exp,o=>micLabelsErr(o,w.tj));
    renderAyah(n, r.marks);
    el.innerHTML=errHtml(r)+`<div class="panel"><small>سمعتُ: ${text}<br>⚠ التعرف الصوتي قد يخطئ أحياناً؛ للتحقق الدقيق من الإملاء والتشكيل استخدم «اكتب من حفظك».</small></div>`;
  },err=>{ if(err&&err!=="no-speech"&&err!=="aborted") el.innerHTML=`<div class="panel err">تعذّر الميكروفون (${err}). اسمح للمتصفح باستخدام الميكروفون.</div>`; });
}
function surahTest(){
  const s=state.surah; const box=$("#surahTest"); stopAudio();
  box.innerHTML=`<div class="panel">🎙 اقرأ السورة كاملة ثم اضغط إيقاف. <button onclick="rec&&rec.stop()" class="primary">⏹ انتهيت</button></div>`;
  const exp=[],map=[]; s.words.forEach((w,ai)=>w.im.forEach((x,wi)=>{ exp.push(baseForm(x,false)); map.push([ai,wi]); }));
  rec=startRec(text=>{
    if(!text){ box.innerHTML=`<div class="panel err">لم أسمع شيئاً.</div>`; return; }
    const got=text.split(/\s+/).map(x=>baseForm(x,false)).filter(Boolean);
    const ops=align(exp,got); const disp=s.words.flatMap(w=>w.tj);
    const r=report(disp,ops,exp,o=>micLabelsErr(o,disp));
    s.ayat.forEach(a=>{ const mk={}; map.forEach(([ai,wi],gi)=>{ if(ai===a.n-1&&r.marks[gi]) mk[wi]=r.marks[gi]; }); renderAyah(a.n,mk); });
    box.innerHTML=errHtml(r);
  },null,true);
}

/* ---------- الكتابة من الحفظ (إملاء + تشكيل/إعراب) ---------- */
function typeTest(n){
  stopAudio(); const el=$("#p"+n);
  el.innerHTML=`<div class="panel"><div>اكتب الآية من حفظك:</div><textarea id="ta${n}" rows="2" placeholder="اكتب هنا..."></textarea>
  <label><input type="checkbox" id="dc${n}"> افحص التشكيل والحركات أيضاً (الإعراب)</label><br>
  <button class="primary" onclick="checkTyped(${n})">✔ تحقّق</button> <button onclick="$('#p${n}').innerHTML=''">إغلاق</button><div id="r${n}"></div></div>`;
}
function checkTyped(n){
  const s=state.surah, w=s.words[n-1];
  const typed=$("#ta"+n).value.trim(); if(!typed) return;
  const strictDia=$("#dc"+n).checked;
  const expUt=w.um.map(x=>voweled(x)), gotUt=typed.split(/\s+/).map(x=>voweled(x));
  const exp=w.im.map(x=>baseForm(x,true)), got=typed.split(/\s+/).map(x=>baseForm(x,true));
  const ops=align(exp,got);
  const final=[]; const marks={}; let ok=0;
  ops.forEach(o=>{
    if(o.t==="ok"){
      // تحقق التشكيل
      if(strictDia){
        const gi=got.indexOf(o.g); 
        const typedW=typed.split(/\s+/)[ops.filter(x=>x.t!=="miss").indexOf(o)];
        const ex=voweled(w.um[o.i]||""), gt=voweled(typedW||"");
        if(w.um.length===w.im.length && DIAC.test(typedW||"") && strip(ex)!==gt && stripLenient(ex)!==stripLenient(gt)){
          marks[o.i]="bad"; final.push({kind:"خطأ في التشكيل/الإعراب",cls:"g",exp:strip(w.tj[o.i]),got:typedW,tip:"الحرف صحيح لكن الحركة (فتحة/ضمة/كسرة/شدّة/تنوين) تحتاج مراجعة"}); return;
        }
      }
      marks[o.i]="ok"; ok++;
    }
    else if(o.t==="near"||o.t==="wrong"){ marks[o.i]="bad";
      const e=exp[o.i]; const kinds=[];
      let kind="خطأ إملائي", tip="";
      if(/[أإآا]/.test(e)!==/[أإآا]/.test(o.g)||o.g.replace(/[اأإآ]/g,"")===e.replace(/[اأإآ]/g,"")) { kind="خطأ في الألف/الهمزة"; tip="راجع كتابة الألف والهمزة"; }
      else if(o.g.replace(/[ةه]/g,"")===e.replace(/[ةه]/g,"")){ kind="خطأ بين التاء المربوطة والهاء"; tip="التاء المربوطة (ة) تختلف عن الهاء (ه)"; }
      else if(o.g.replace(/[يى]/g,"")===e.replace(/[يى]/g,"")){ kind="خطأ بين الياء والألف المقصورة"; tip="راجع الياء (ي) والألف المقصورة (ى)"; }
      else if(o.t==="wrong"){ kind="كلمة مختلفة"; tip="هذه ليست الكلمة الصحيحة؛ استمع للآية ثم أعد"; }
      else tip="حرف زائد أو ناقص أو مبدّل في الكلمة";
      const cf=confusionTip(strip(w.tj[o.i]),o.g); if(cf){ kind="خطأ في مخرج/صفة الحرف"; tip=cf; }
      final.push({kind,cls:o.t==="near"?"s":"",exp:strip(w.tj[o.i]),got:o.g,tip:tip+rulesHtml(w.tj[o.i])});
    }
    else if(o.t==="miss"){ marks[o.i]="miss"; final.push({kind:"كلمة ناقصة",cls:"s",exp:strip(w.tj[o.i]),got:"—",tip:"نسيتَ هذه الكلمة"}); }
    else if(o.t==="extra"){ final.push({kind:"كلمة زائدة",cls:"",exp:"—",got:o.g,tip:"هذه الكلمة ليست في الآية"}); }
  });
  renderAyah(n,marks);
  $("#r"+n).innerHTML=errHtml({ok,errs:final,total:w.tj.length});
}
function stripLenient(x){ return x.replace(/[\u064B-\u0652]/g,""); }

/* ---------- تشغيل ---------- */
function route(){
  const m=location.hash.match(/s(\d+)/);
  if(m){ const id=+m[1]; if(!state.surah||state.surah.id!==id) openSurah(id); }
  else if(state.surah||!app.innerHTML) home();
}
window.addEventListener("load",route);
window.addEventListener("hashchange",route);

/* ---------- المنشاوي مع ترديد الأطفال (المصحف المعلّم) ----------
   الملف صوتي واحد لكل سورة: الشيخ يقرأ الآية ثم يردّدها الأطفال.
   نقسّم الملف تلقائياً حسب فترات الصمت (٢ مقطع لكل آية: الشيخ ثم الأطفال). */
const kids={sid:null,audio:null,segs:null,stopAt:null,raf:0,info:""};
function isKids(){ const r=RECITERS.find(x=>x.folder===state.reciter); return !!(r&&r.kids); }
function kidsChip(t){ const c=$("#kidsChip"); if(c){ c.textContent=t||""; c.style.display=t?"block":"none"; } }
function segmentAudio(ab, parts){
  const n=parts/2; // عدد الآيات
  const d=ab.getChannelData(0), sr=ab.sampleRate, win=Math.floor(sr*0.03), N=Math.floor(d.length/win), w=win/sr;
  const rms=new Float32Array(N);
  for(let i=0;i<N;i++){ let s=0; for(let j=i*win;j<(i+1)*win;j++) s+=d[j]*d[j]; rms[i]=Math.sqrt(s/win); }
  const sorted=Array.from(rms).sort((a,b)=>a-b), p95=sorted[Math.floor(N*0.95)];
  let first=0,last=N-1; while(first<N&&rms[first]<p95*0.03) first++; while(last>0&&rms[last]<p95*0.03) last--;
  const startT=first*w, endT=(last+1)*w;
  // فترات الصمت المرشّحة
  const thr=p95*0.18; let gaps=[]; let i=first;
  while(i<=last){ if(rms[i]<thr){ let j=i; while(j<=last&&rms[j]<thr) j++; if((j-i)*w>=0.15) gaps.push({s:i*w,e:j*w,len:(j-i)*w}); i=j; } else i++; }
  if(gaps.length<parts-1) return {segs:null,info:`فترات الصمت ${gaps.length} أقل من المطلوب ${parts-1}`};
  if(gaps.length>parts*3){ const keep=new Set(gaps.slice().sort((a,b)=>b.len-a.len).slice(0,parts*3)); gaps=gaps.filter(g=>keep.has(g)); }
  const M=gaps.length, cs=gaps.map(g=>g.s), ce=gaps.map(g=>g.e), cl=gaps.map(g=>g.len);
  const E=i=>i<0?startT:ce[i], S=j=>j>=M?endT:cs[j], L=j=>j>=M?0:cl[j];
  // برمجة ديناميكية: كل آية = مقطعان (الشيخ ثم الأطفال) متقاربان في الطول
  const INF=1e9, mu=0.3;
  let prev=new Array(M+2).fill(INF); prev[0]=0; // الفهرس i+1
  const back=[];
  for(let k=0;k<n;k++){
    const cur=new Array(M+2).fill(INF), bp=new Array(M+2).fill(null);
    const jEnd=(k===n-1)?[M]:[...Array(M).keys()];
    for(const j of jEnd){
      for(let ii=-1;ii<j;ii++){
        const pv=prev[ii+1]; if(pv>=INF) continue;
        for(let m=ii+1;m<j;m++){
          const d1=S(m)-E(ii), d2=S(j)-E(m); if(d1<0.4||d2<0.4) continue;
          const c=pv+Math.abs(d1-d2)/Math.max(d1,d2)-mu*(L(m)+L(j));
          if(c<cur[j+1]){ cur[j+1]=c; bp[j+1]=[ii,m]; }
        }
      }
    }
    back.push(bp); prev=cur;
  }
  if(prev[M+1]>=INF) return {segs:null,info:"تعذّر إيجاد تقسيم مناسب"};
  const segs=[]; let j=M;
  for(let k=n-1;k>=0;k--){ const [ii,m]=back[k][j+1]; segs.unshift({start:E(m),end:S(j)}); segs.unshift({start:E(ii),end:S(m)}); j=ii; }
  const diffs=[]; for(let k=0;k<n;k++){ const a=segs[2*k],b=segs[2*k+1]; const d1=a.end-a.start,d2=b.end-b.start; diffs.push(Math.abs(d1-d2)/Math.max(d1,d2)); }
  const avg=diffs.reduce((x,y)=>x+y,0)/n;
  return {segs,avg,info:`تقسيم تلقائي: ${n} مقطع مزدوج — تشابه طول الشيخ/الأطفال: متوسط الفرق ${(avg*100).toFixed(0)}٪ | مقاطع: ${segs.map(s=>s.start.toFixed(1)+"-"+s.end.toFixed(1)).join(", ")}`};
}// الشيخ المنشاوي يبدأ كل سورة بالبسملة (شيخ + أطفال)؛ نجرّب التقسيم مع البسملة أولاً ثم بدونها ونختار الأنسب
function segmentSmart(ab,count){
  const r=segmentAudio(ab,2*(count+1));
  if(r.segs&&r.avg<=0.12){ r.bism=true; r.info="مع البسملة — "+r.info; return r; }
  const r2=segmentAudio(ab,2*count);
  if(r2.segs&&(!r.segs||r2.avg<r.avg)){ r2.bism=false; r2.info="بدون بسملة — "+r2.info; return r2; }
  if(r.segs){ r.bism=true; r.info="مع البسملة — "+r.info; }
  return r;
}async function kidsLoad(sid){
  if(kids.sid===sid&&kids.audio) return;
  const r=RECITERS.find(x=>x.folder===state.reciter);
  kidsChip("⏳ جاري تحميل تلاوة المنشاوي مع الأطفال...");
  const res=await fetch(BUNDLED_AUDIO()[r.folder]?`audio/${r.folder}/${pad(sid)}.mp3`:r.url(sid)); if(!res.ok) throw new Error("http "+res.status);
  const buf=await res.arrayBuffer();
  const blob=new Blob([buf.slice(0)],{type:"audio/mpeg"});
  const AC=window.AudioContext||window.webkitAudioContext; const ctx=new AC();
  let seg={segs:null,info:"تعذّر تحليل الملف"};
  try{ const ab=await ctx.decodeAudioData(buf); seg=segmentSmart(ab,QURAN.find(s=>s.id===sid).count); }catch(e){}
  try{ ctx.close(); }catch(e){}
  if(kids.audio){ kids.audio.pause(); URL.revokeObjectURL(kids.audio.src); }
  kids.audio=new Audio(URL.createObjectURL(blob)); kids.sid=sid; kids.off=seg.bism?1:0; kids.segs=seg.segs; kids.info=seg.info; window.kidsInfo=seg.info;
  kidsChip("");
  let d=$("#kidsInfo"); if(!d){ d=document.createElement("div"); d.id="kidsInfo"; d.style.cssText="text-align:center;font-size:.8rem;color:#777"; const tb=$(".toolbar"); if(tb) tb.after(d); } d.textContent=kids.info;
}
function kidsStop(){ cancelAnimationFrame(kids.raf); kids.stopAt=null; if(kids.audio) kids.audio.pause(); kidsChip(""); clearPlaying(); }
async function kidsPlay(n,single){
  const my=gen, sid=state.surah.id;
  try{ await kidsLoad(sid); }catch(e){ kidsChip(""); alert("تعذّر تحميل التلاوة. تأكد من الإنترنت."); return; }
  if(my!==gen) return;
  const a=kids.audio, segs=kids.segs;
  const off=kids.off||0;
  if(segs){ const si=(!single&&n===1)?0:2*(n-1+off); a.currentTime=Math.max(0,segs[si].start-0.12); kids.stopAt=single?segs[2*(n+off)-1].end+0.25:null; }
  else { a.currentTime=0; kids.stopAt=null; if(n>1||single) kidsChip("⚠ لم أستطع تقسيم الآيات، سيُشغَّل الملف من البداية"); }
  a.onended=()=>{ cancelAnimationFrame(kids.raf); kidsChip(""); clearPlaying(); };
  a.play().catch(()=>{});
  const tick=()=>{
    if(my!==gen) return;
    const t=a.currentTime;
    if(kids.stopAt&&t>=kids.stopAt){ kidsStop(); return; }
    if(segs){
      let k=0; for(let i=0;i<segs.length;i++){ if(t>=segs[i].start-0.15) k=i; else break; }
      const ay=Math.floor(k/2)-off+1, who=k%2===0?(ay<1?"🎙 البسملة — الشيخ المنشاوي":"🎙 الشيخ المنشاوي"):(ay<1?"👦 البسملة — الأطفال":"👦 ترديد الأطفال");
      const el=ay<1?$(".bism"):$("#a"+ay);
      if(el&&!el.classList.contains("playing")){ clearPlaying(); el.classList.add("playing"); const r=el.getBoundingClientRect(); if(r.top<80||r.bottom>innerHeight-200) el.scrollIntoView({behavior:"smooth",block:"center"}); }
      kidsChip(who);
    }
    if(!a.paused&&!a.ended) kids.raf=requestAnimationFrame(tick);
  };
  kids.raf=requestAnimationFrame(tick);
}
if("serviceWorker" in navigator && location.protocol.startsWith("http") && !window.Capacitor?.isNativePlatform?.()) navigator.serviceWorker.register("sw.js").catch(()=>{});
