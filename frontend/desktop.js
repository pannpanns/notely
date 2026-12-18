/* Notely 2.2 desktop adapter. No CDN, credentials protected locally with Windows DPAPI. */
'use strict';
const engine = {base:'',token:'',ready:false, gpu:false, gpuReport:'', selectedSpeaker:null, selectedMic:null, state:'idle', since:0, polling:false, currentJob:'',transcriptionDownloadJob:'',summaryJob:'', transcribeJob:'',ollamaJob:'',modelReady:false,previews:[],previewSignature:'', lastSession:null, cudaJob:'', cudaDownloaded:false, hasNvidia:false, preferCuda:true};
const choiceIds = {
 'maleo-turbo':'Indonesia Turbo (terlatih, GPU)', 'cahya-medium':'Indonesia Medium (Cahya ID)', 'maleo-small':'Indonesia Small (terlatih)',
 'whisper-turbo-int8':'Whisper Turbo INT8 (cepat)', 'whisper-small':'Whisper small (umum)', 'whisper-medium':'Whisper medium (umum)',
 'whisper-turbo':'Whisper turbo (umum)', 'whisper-large':'Whisper large-v3 (umum)'
};
function native(){return window.__TAURI__?.core?.invoke;}
async function api(path,payload){
 if(!engine.ready)throw Error('Mesin transkripsi belum siap. Tutup dan buka Notely kembali.');
 const res=await fetch(engine.base+path,{method:payload===undefined?'GET':'POST',headers:{Authorization:'Bearer '+engine.token,...(payload===undefined?{}:{'Content-Type':'application/json'})},...((payload===undefined)?{}:{body:JSON.stringify(payload)})});
 const obj=await res.json(); if(!res.ok||obj.error)throw Error(obj.error||'Server tidak merespons.'); return obj;
}
function alertError(error){toast(String(error?.message||error).slice(0,200));}

let splashStuckTimer=null;
function clearSplashWatchdog(){
 if(splashStuckTimer){clearTimeout(splashStuckTimer);splashStuckTimer=null;}
}
function armSplashWatchdog(){
 clearSplashWatchdog();
 splashStuckTimer=setTimeout(()=>{
   const splash=document.getElementById('startup-splash');
   if(!splash||splash.classList.contains('splash-fade-out'))return;
   showSplashActions('Proses memakan waktu lebih lama dari biasanya. Anda bisa mencoba lagi atau lanjut ke Beranda.');
 },45000);
}

function showStartupSplash(){
 if(document.getElementById('startup-splash'))return;
 const el=document.createElement('div');
 el.id='startup-splash';
 el.innerHTML=`
  <div class="splash-aura" aria-hidden="true"></div>
  <div class="splash-minimal">
    <div class="splash-brand-row">
      <img src="assets/notely.svg" alt="Notely" class="splash-logo-clean">
      <div class="splash-brand-copy-wrap">
        <div class="splash-brand-copy">
          <span class="splash-brand-name">Notely</span>
          <span class="splash-version-tag">v${window.APP_VERSION||'1.3.28'}</span>
        </div>
        <div class="splash-brand-sub">Ruang catatan &amp; transkripsi AI lokal</div>
      </div>
    </div>

    <div class="splash-bar-block">
      <div class="splash-progress-track">
        <div class="splash-progress-fill indeterminate" id="splash-progress-bar"></div>
      </div>
      <div class="splash-status-line">
        <span class="splash-status-text" id="splash-status-text">Mohon tunggu sebentar…</span>
        <span class="splash-percent-text" id="splash-percent-text"></span>
      </div>
      <div class="splash-substatus-text" id="splash-substatus-text">Sedang menyiapkan komponen lokal dan memeriksa pembaruan</div>
    </div>

    <div class="splash-meta-row" id="splash-meta-row" hidden>
      <span class="splash-hardware-badge" id="splash-gpu-chip">
        <span class="splash-hw-dot"></span>
        <span id="splash-gpu-text"></span>
      </span>
    </div>

    <div class="splash-actions" id="splash-actions" hidden>
      <button class="button" id="splash-skip-btn" type="button">Lanjutkan ke Beranda</button>
      <button class="button accent" id="splash-retry-btn" type="button">Coba Lagi</button>
    </div>
  </div>`;
 document.body.appendChild(el);
 armSplashWatchdog();
 document.getElementById('splash-skip-btn')?.addEventListener('click',hideStartupSplash);
 document.getElementById('splash-retry-btn')?.addEventListener('click',()=>{
   const act=document.getElementById('splash-actions');
   if(act)act.setAttribute('hidden','');
   const bar=document.getElementById('splash-progress-bar');
   if(bar){bar.className='splash-progress-fill indeterminate';bar.style.width='';}
   armSplashWatchdog();
   startup();
 });
}

function updateSplash(title,subtitle,percent,gpuText){
 const t=document.getElementById('splash-status-text');
 const s=document.getElementById('splash-substatus-text');
 const b=document.getElementById('splash-progress-bar');
 const pct=document.getElementById('splash-percent-text');
 const g=document.getElementById('splash-gpu-text');
 const meta=document.getElementById('splash-meta-row');
 if(t&&title)t.textContent=title;
 if(s&&subtitle)s.textContent=subtitle;
 if(b){
   if(typeof percent==='number'){
     const clamped=Math.max(0,Math.min(100,Math.round(percent)));
     b.className='splash-progress-fill';
     b.style.width=clamped+'%';
     if(pct)pct.textContent=clamped+'%';
   }else{
     b.className='splash-progress-fill indeterminate';
     b.style.width='';
     if(pct)pct.textContent='';
   }
 }
 if(g&&gpuText){
   g.textContent=gpuText;
   if(meta)meta.removeAttribute('hidden');
 }
 if(title||typeof percent==='number')armSplashWatchdog();
}

function showSplashActions(errorMsg){
 clearSplashWatchdog();
 const s=document.getElementById('splash-status-text');
 const sub=document.getElementById('splash-substatus-text');
 const act=document.getElementById('splash-actions');
 const bar=document.getElementById('splash-progress-bar');
 if(s)s.textContent='Penyiapan Belum Selesai';
 if(sub&&errorMsg)sub.textContent=errorMsg;
 if(bar){bar.className='splash-progress-fill is-error';bar.style.width='100%';}
 if(act)act.removeAttribute('hidden');
}

function hideStartupSplash(){
 clearSplashWatchdog();
 const splash=document.getElementById('startup-splash');
 if(!splash)return;
 splash.classList.add('splash-fade-out');
 setTimeout(()=>splash.remove(),190);
}

async function waitForModelStorage(timeoutMs=15000){
 const deadline=Date.now()+timeoutMs;
 while(Date.now()<deadline){
  const data=await api('/preferences',{});
  state.modelStorage=data.modelRoot||'';
  if(data.storageError)throw Error(data.storageError);
  if(data.storageReady!==false&&state.modelStorage)return true;
  await new Promise(r=>setTimeout(r,250));
 }
 return false;
}

async function prepareModelOnStartup(gpuBadge, opts={}){
 const background=Boolean(opts.background);
 try{
  const ready=background?await waitForModelStorage(15000):await ensureModelStorage();
  if(!ready){
   if(!background)hideStartupSplash();
   return;
  }
  let targetKey=state.settings.model||(engine.hasNvidia?'maleo-turbo':'maleo-small');
  if(!choiceIds[targetKey])targetKey=engine.hasNvidia?'maleo-turbo':'maleo-small';
  state.settings.model=targetKey;
  persistSettings();

  engine.preferCuda=engine.hasNvidia;
  const targetLabel=choiceIds[targetKey]||'Indonesia Turbo';
  const gpuMode=engine.preferCuda?'Otomatis':'CPU';

  if(background){
   window.__notelyStatus='Menyiapkan model AI…';
   const note=document.querySelector('.app-strip .preview-note');
   if(note)note.innerHTML=`<span class="dot"></span>${esc(window.__notelyStatus)}`;
  }else{
   updateSplash(`Memuat ${targetLabel}...`,'Menyiapkan bobot AI ke memori...',null,gpuBadge);
  }

  if(engine.preferCuda&&!engine.cudaDownloaded&&engine.hasNvidia){
   try{
    if(!background)updateSplash('Menyiapkan pustaka CUDA NVIDIA...','Mengunduh komponen akselerasi GPU resmi...',null,gpuBadge);
    const cj=await api('/cuda/prepare',{});
    engine.cudaJob=cj.job;
    for(let i=0;i<180;i++){
     await new Promise(r=>setTimeout(r,500));
     const s=await api('/status?since='+engine.since);
     if(s.jobs?.[cj.job]?.status==='done'){engine.cudaJob='';engine.cudaDownloaded=true;break;}
     if(s.jobs?.[cj.job]?.status==='error'){engine.cudaJob='';break;}
     if(!background&&s.jobs?.[cj.job]?.message){updateSplash('Menyiapkan CUDA NVIDIA...',s.jobs[cj.job].message,null,gpuBadge);}
    }
   }catch(e){console.warn('CUDA auto-prep skipped:',e);}
  }

  const res=await api('/model/prepare',{model:choiceIds[targetKey],gpu:gpuMode});
  engine.currentJob=res.job;
  engine.backgroundWarmup=background;

  if(background){
   return;
  }

  let attempts=0;
  const maxAttempts=1200;
  while(attempts<maxAttempts){
   await new Promise(r=>setTimeout(r,200));
   attempts++;
   const s=await api('/status?since='+engine.since);
   engine.since=s.latest||engine.since;
   const job=s.jobs?.[res.job];

   if(engine.modelReady||job?.status==='done'){
    engine.currentJob='';
    engine.modelReady=true;
    safeStore.set('notelySetupComplete',true);
    window.__notelyStatus=job?.result?.backend||'Model siap';
    updateSplash('Siap digunakan',`${targetLabel} aktif di memori`,100,gpuBadge);
    setTimeout(hideStartupSplash,140);
    return;
   }
   if(job?.status==='running'){
    attempts=Math.min(attempts,10);
    const msg=job.message||'Memuat model ke memori…';
    const pct=typeof job.percent==='number'?Math.min(92,Math.max(60,Math.round(60+(job.percent*0.32)))):75;
    updateSplash(`Memuat model AI (${targetLabel})…`,msg,pct,gpuBadge);
   }else if(job?.status==='error'){
    engine.currentJob='';
    console.warn('Model prep error:',job.message);
    if(gpuMode!=='CPU'){
     updateSplash('Beralih ke mode CPU...','GPU tidak merespons, beralih ke mode CPU...',null,'Mode CPU');
     try{
      const cpuKey='maleo-small';
      state.settings.model=cpuKey;
      persistSettings();
      const cpuRes=await api('/model/prepare',{model:choiceIds[cpuKey],gpu:'CPU'});
      engine.currentJob=cpuRes.job;
      res.job=cpuRes.job;
      continue;
     }catch(e2){
      showSplashActions('Persiapan model belum berhasil: '+(job.message||'Koneksi jaringan diperlukan'));
      return;
     }
    }else{
     showSplashActions('Gagal menyiapkan model: '+job.message);
     return;
    }
   }
  }
  showSplashActions('Waktu tunggu habis. Anda dapat membuka beranda dan menyiapkan model nanti.');
 }catch(err){
  console.warn('Startup model prepare error:',err);
  if(!background)showSplashActions('Model belum siap: '+err.message);
 }
}

async function startup(){
 const returningUser=Boolean(safeStore.get('notelySetupComplete'));
 const cachedGpu=safeStore.get('notelyLastGpu');
 if(cachedGpu&&typeof cachedGpu==='object'){
  engine.hasNvidia=Boolean(cachedGpu.hasNvidia);
  engine.cudaDownloaded=Boolean(cachedGpu.cudaDownloaded);
  engine.gpu=Boolean(cachedGpu.gpu);
 }
 showStartupSplash();
 if(!native()) {
  updateSplash('Mode Pratinjau','Backend desktop tidak tersedia di peramban web.',100);
  window.__notelyStatus='Mode pratinjau — backend desktop tidak tersedia';
  setTimeout(hideStartupSplash,120);
  render();
  return;
 }

 updateSplash('Menghubungkan mesin desktop…','Memulai koneksi backend lokal…',25);
 let data;for(let attempt=0;attempt<140;attempt++){
  try{data=await native()('bridge_connection');if(data?.url&&data?.token)break;}catch{}
  await new Promise(r=>setTimeout(r,25));
 }
 if(!data?.url) {
  window.__notelyStatus='Backend tidak terhubung';
  showSplashActions('Backend desktop Notely tidak dapat dihubungi. Coba jalankan ulang aplikasi.');
  render();
  return;
 }
 engine.base=data.url;engine.token=data.token;engine.ready=true;

 updateSplash('Menyiapkan mesin lokal…','Menghubungkan server transkripsi…',55);
 for(let attempt=0;attempt<220;attempt++){
  try{await api('/status');break;}catch(e){
   if(attempt===219){
    engine.ready=false;
    window.__notelyStatus='Backend gagal memulai';
    showSplashActions('Backend lokal gagal merespons. Tutup dan buka kembali Notely.');
    render();
    return;
   }
   await new Promise(r=>setTimeout(r,35));
  }
 }
 window.__notelyStatus='Mesin lokal terhubung';

 const loadPrefs=async()=>{
  try{const saved=await api('/preferences',{});state.savedKeys=saved.keys||{};state.apiKey=state.savedKeys[state.settings.provider]||'';state.modelStorage=saved.modelRoot||'';}catch(e){console.warn(e);}
 };

 (function schedulePoll(){
  poll().finally(()=>{
   const fast=engine.state==='recording'||engine.state==='stopping'||state.recording;
   setTimeout(schedulePoll,fast?180:500);
  });
 })();

 // Returning users with cached setup enter Beranda immediately while devices, sessions, GPU & model warm up in background!
 if(returningUser){
  render();
  hideStartupSplash();
  const prefsP=loadPrefs();
  const gpuP=detectGpu();
  const sessionsP=loadSessions().then(()=>{if(state.page==='home'||state.page==='recordings'||state.page==='notes')refreshPage();}).catch(()=>{});
  const devicesP=findDevices().then(()=>{if(state.page==='settings'&&state.tab==='recordings')applyDeviceDropdown();}).catch(()=>{});
  Promise.allSettled([prefsP,gpuP]).then(()=>{
   engine.deviceChecked=true;
   const gpuBadge=engine.hasNvidia?`NVIDIA GPU (${engine.gpu?'CUDA Siap':'Terdeteksi'})`:'Mode CPU (Hemat Daya)';
   prepareModelOnStartup(gpuBadge,{background:true});
  });
  Promise.allSettled([sessionsP,devicesP]).then(()=>{
   if(typeof loadLocalCatalog==='function')loadLocalCatalog();
   if(typeof loadTranscriptionSizes==='function')loadTranscriptionSizes();
  });
  return;
 }

 updateSplash('Memuat ruang kerja & perangkat…','Mendeteksi audio, GPU, dan catatan Anda…',80);
 await Promise.allSettled([loadPrefs(),loadSessions(),findDevices(),detectGpu()]);
 engine.deviceChecked=true;
 render();
 const welcomeStart=document.getElementById('wizard-start');if(welcomeStart){welcomeStart.disabled=false;welcomeStart.textContent='Mulai persiapan →';}
 const gpuChoice=document.getElementById('wizard-use-cuda');if(gpuChoice){gpuChoice.disabled=!engine.hasNvidia;gpuChoice.checked=engine.hasNvidia;}
 const gpuNote=document.getElementById('wizard-gpu-note');if(gpuNote)gpuNote.textContent=window.__notelyGpuStatus||'';

 const gpuBadge=engine.hasNvidia?`NVIDIA GPU (${engine.gpu?'CUDA Siap':'Terdeteksi'})`:'Mode CPU (Hemat Daya)';

 if(typeof loadLocalCatalog==='function')loadLocalCatalog();
 if(typeof loadTranscriptionSizes==='function')loadTranscriptionSizes();

 updateSplash('Menyiapkan model AI transkripsi…','Memuat model ke memori agar siap merekam…',null,gpuBadge);
 await prepareModelOnStartup(gpuBadge,{background:false});
}

async function activateSavedModel(){
 try{if(!await ensureModelStorage())return;const j=await api('/model/prepare',{model:choiceIds[state.settings.model],gpu:engine.preferCuda?'Otomatis':'CPU'});engine.currentJob=j.job;
  window.__notelyStatus='Memuat model pilihan terakhir…';
 }catch(e){window.__notelyStatus='Model perlu disiapkan · '+e.message;}
}
async function loadSessions(){
 state.folders=await api('/folders');
 const result=await api('/sessions');let found=Array.isArray(result)?result:[];
 meetings.splice(0,meetings.length);
 for(const x of found.sort((a,b)=>String(a.id).localeCompare(String(b.id)))){
  meetings.push({id:x.id,folder:x.folder||'',title:x.title||'Rekaman',when:(x.date||x.id).replace('T',' ').replaceAll('_',' '),duration:'',type:'Lokal',sizeBytes:x.sizeBytes||0,audioBytes:x.audioBytes||0,summary:null,context:'',rows:[]});
 }
 if(!meetings.some(m=>m.id===state.selected))state.selected=meetings.at(-1)?.id||null;
}
async function findDevices(){
 const response=await api('/devices');const speakers=response.speakers||[];
 engine.speakers=speakers;engine.microphones=response.microphones||[];
 engine.selectedSpeaker=speakers.find(d=>d.index===response.default)||speakers[0]||null;
 if(!engine.selectedSpeaker) window.__notelyStatus='Speaker belum ditemukan · periksa output Windows';
}
async function detectGpu(){
 try{const x=await api('/gpu');engine.gpuReport=String(x.report||'');
 engine.hasNvidia=Boolean(x.nvidia);
 engine.cudaDownloaded=Boolean(x.cudaInstalled);
 const match=engine.gpuReport.match(/CTranslate2:\s*(\d+)\s*GPU/);
 engine.gpu=Boolean(match&&Number(match[1])>0&&engine.cudaDownloaded);
 safeStore.set('notelyLastGpu',{hasNvidia:engine.hasNvidia,cudaDownloaded:engine.cudaDownloaded,gpu:engine.gpu});
 window.__notelyGpuStatus=engine.hasNvidia?'NVIDIA terdeteksi: '+x.nvidia+' · '+(engine.cudaDownloaded?'Paket GPU tersedia.':'Percepatan CUDA dapat diunduh saat persiapan.'):'Tidak ada NVIDIA yang terdeteksi. CPU digunakan otomatis.';
 }catch(err){window.__notelyGpuStatus='Pemeriksaan GPU gagal: '+err.message;engine.gpu=false;}
}
async function loadSession(id){
 state.summaryError='';
 if(!id||id==='empty')return;
 const data=await api('/session?id='+encodeURIComponent(id));
 const m=meetings.find(x=>x.id===id);if(!m)return;
 m.title=data.meta?.judul||m.title;
 m.rows=(data.segments||[]).map(s=>[Number(s.start||0),String(s.text||'')]);
 if(data.edited&&data.transcript){m.rows=[[0,data.transcript]];}
 m.realSummary=data.summary||'';m.sizeBytes=data.sizeBytes||0;m.audioBytes=data.audioBytes||0;
 m.summary=Boolean(data.summary);m.instructions=m.instructions||'';m.context='';
 m.when=data.meta?.tanggal||m.when;
 state.selected=id;state.page='notes';render();
}
let pollBusy=false;
async function poll(){
 if(!engine.ready||pollBusy)return;pollBusy=true;
 try{
 const s=await api('/status?since='+engine.since);engine.since=s.latest||engine.since;
 engine.state=s.state;
 if(typeof updateRecordingDock==='function')updateRecordingDock(s.spectra||[],s.state,s.elapsed);
 const nextPreview=JSON.stringify(s.preview||[]);
 if(nextPreview!==engine.previewSignature){
   engine.previewSignature=nextPreview;engine.previews=s.preview||[];
   if(state.recording&&state.page==='notes')updateLiveTranscript(getMeeting());
 }
 window.__notelyStatus=s.state==='recording'?'● Sedang merekam · '+(s.backend||'AI diproses'):s.state==='stopping'?'Menyimpan dan menyelesaikan transkrip…':s.backend==='Belum diuji'?(engine.currentJob?'Menyiapkan model AI…':'Model belum disiapkan'):(s.backend||'Siap');
 const stripNote=document.querySelector('.app-strip .preview-note');
 if(stripNote)stripNote.innerHTML=`<span class="dot"></span>${esc(window.__notelyStatus)}`;
 for(const e of s.events||[]){
  if(e.event==='transcript'){
   const m=getMeeting();if(!m||m.id==='empty')continue;
   for(const seg of e.value||[])m.rows.push([Number(seg.start||0),String(seg.text||'')]);
   if(state.page==='notes')updateLiveTranscript(m);
  }
  if(e.event==='finished'){
   engine.state='idle';state.recording=false;clearInterval(state.recordTimer);
   await native()('set_busy_guard',{value:false}).catch(()=>{});
   await loadSessions();const session=e.value?.session;
   if(session)await loadSession(session); else render();
   toast('Rekaman disimpan. Transkrip sudah tersedia.');
  }
  if(e.event==='notice')toast(e.value);
 }
 if(engine.transcribeJob&&s.jobs?.[engine.transcribeJob]?.status==='done'){
  engine.transcribeJob='';if(state.selected)await loadSession(state.selected);toast('Transkripsi audio selesai.');
 }
 if(engine.transcribeJob&&s.jobs?.[engine.transcribeJob]?.status==='error'){
  const error=s.jobs[engine.transcribeJob].message;engine.transcribeJob='';alertError(error);
 }
 if(engine.summaryJob&&s.jobs?.[engine.summaryJob]?.status==='running'){
  updateSummaryStream(s.jobs[engine.summaryJob]);
 }
 if(engine.summaryJob&&s.jobs?.[engine.summaryJob]?.status==='done'){
  engine.summaryJob='';state.summaryLoading=false;
  if(state.selected===engine.summarySession)await loadSession(engine.summarySession);
  else refreshPage();
  engine.summaryPreview='';engine.summaryStream=null;toast('Ringkasan selesai.');
 }
 updateStorageProgress(s.jobs||{});
 if(typeof updateDownloadCenter==='function')updateDownloadCenter(s.jobs||{});
 if(engine.ollamaJob&&s.jobs?.[engine.ollamaJob]?.status==='done'){
  engine.ollamaJob='';if(typeof loadLocalCatalog==='function')loadLocalCatalog();toast('Model lokal Ollama berhasil diunduh.');
 }
 if(engine.ollamaJob&&s.jobs?.[engine.ollamaJob]?.status==='cancelled'){
  engine.ollamaJob='';if(typeof loadLocalCatalog==='function')loadLocalCatalog();toast('Unduhan model AI dibatalkan dan file sementara dihapus.');
  if(state.page==='settings'&&state.tab==='summary')refreshPage();
 }
 if(engine.ollamaJob&&s.jobs?.[engine.ollamaJob]?.status==='error'){
  const err=s.jobs[engine.ollamaJob].message;engine.ollamaJob='';alertError('Ollama: '+err);
  if(state.page==='settings'&&state.tab==='summary')refreshPage();
 }
 if(engine.summaryJob&&s.jobs?.[engine.summaryJob]?.status==='error'){
  updateSummaryStream(s.jobs[engine.summaryJob]);const error=s.jobs[engine.summaryJob].message;engine.summaryJob='';state.summaryLoading=false;state.summaryError=error;refreshPage();alertError(error);
 }
 if(engine.summaryJob&&s.jobs?.[engine.summaryJob]?.status==='cancelled'){
  engine.summaryJob='';state.summaryLoading=false;engine.summaryPreview='';engine.summaryStream=null;refreshPage();toast('Ringkasan dibatalkan.');
 }
 if(engine.cudaJob&&s.jobs?.[engine.cudaJob]){
  const j=s.jobs[engine.cudaJob]; const statusEl=document.getElementById('wizard-status');
  if(statusEl&&j.status==='running')statusEl.textContent='Menyiapkan NVIDIA: '+(j.message||'Mengunduh komponen…');
  if(j.status==='done'){
    engine.cudaJob='';engine.cudaDownloaded=true;
    if(statusEl)statusEl.textContent='CUDA terunduh. Sekarang menyiapkan model bahasa…';
    try{const res=await api('/model/prepare',{model:choiceIds[state.settings.model],gpu:'CUDA'});engine.currentJob=res.job;}
    catch(err){if(statusEl)statusEl.textContent='Gagal menyiapkan model GPU: '+err.message; const btn=document.getElementById('wizard-install');if(btn)btn.disabled=false;}
  } else if(j.status==='error'){
    engine.cudaJob=''; if(statusEl)statusEl.textContent='CUDA gagal: '+j.message+'. Anda bisa mencoba mode CPU.';
    const btn=document.getElementById('wizard-install');if(btn)btn.disabled=false;
    const cb=document.getElementById('wizard-use-cuda');if(cb)cb.checked=false;
  }
 }
 if(engine.transcriptionDownloadJob&&s.jobs?.[engine.transcriptionDownloadJob]){
  const tj=s.jobs[engine.transcriptionDownloadJob];
  if(tj.status==='done'){
   engine.transcriptionDownloadJob='';
   if(typeof loadTranscriptionSizes==='function')loadTranscriptionSizes(true);
   toast('Model transkripsi berhasil diunduh.');
  }else if(tj.status==='cancelled'){
   engine.transcriptionDownloadJob='';
   if(typeof loadTranscriptionSizes==='function')loadTranscriptionSizes(true);
   toast('Unduhan dibatalkan dan file sementara dihapus.');
  }else if(tj.status==='error'){
   const err=tj.message||'Unduhan gagal.';engine.transcriptionDownloadJob='';
   alertError('Model transkripsi: '+err);
   if(state.page==='settings'&&state.tab==='transcription')refreshPage();
  }
 }
 if(engine.currentJob&&s.jobs?.[engine.currentJob]){
  const j=s.jobs[engine.currentJob];const el=document.getElementById('wizard-status');
  if(el)el.textContent=(j.status==='running'?'Menyiapkan model: ':'')+(j.message||'');
  if(j.status==='done'){
   engine.currentJob='';engine.backgroundWarmup=false;engine.modelReady=true;state.previousTranscriptionModel='';
   safeStore.set('notelySetupComplete',true);
   const el=document.getElementById('wizard-status');
   if(el)el.textContent='Model siap · '+(j.result?.backend||'');
   const button=document.getElementById('wizard-finish');if(button){button.disabled=false;button.textContent='Selesai & buka Notely';}
   window.__notelyStatus=j.result?.backend||'Model siap';
   const note=document.querySelector('.app-strip .preview-note');
   if(note)note.innerHTML=`<span class="dot"></span>${esc(window.__notelyStatus)}`;
   if(typeof loadTranscriptionSizes==='function')loadTranscriptionSizes(true);
   if(!document.getElementById('setup-wizard')&&state.page==='settings'&&state.tab==='transcription'){
    const activeM=models.find(x=>x.id===state.settings.model);
    toast((activeM?activeM.name:'Model transkripsi')+' siap digunakan.');
   }
  }
  if(j.status==='cancelled'){
   engine.currentJob='';engine.backgroundWarmup=false;
   if(state.previousTranscriptionModel){
    state.settings.model=state.previousTranscriptionModel;
    state.previousTranscriptionModel='';
    persistSettings();
   }
   if(typeof loadTranscriptionSizes==='function')loadTranscriptionSizes(true);
   if(!document.getElementById('setup-wizard')){
    toast('Unduhan dibatalkan dan file sementara dihapus.');
    if(state.page==='settings'&&state.tab==='transcription')refreshPage();
   }
  }
  if(j.status==='error'){
   engine.currentJob='';engine.backgroundWarmup=false;const el=document.getElementById('wizard-status');if(el)el.textContent='Persiapan gagal: '+j.message;
   const button=document.getElementById('wizard-install');if(button)button.disabled=false;
   if(!document.getElementById('setup-wizard')){
    alertError('Gagal menyiapkan model: '+j.message);
    if(state.page==='settings'&&state.tab==='transcription')refreshPage();
   }
  }
 }
 if(state.recording){const timer=document.getElementById('demo-timer');if(timer)timer.textContent=ts(Number(s.elapsed||0));}
 }catch(e){ /* Device may be temporarily busy; next polling cycle retries. */ }
 finally{pollBusy=false;}
}
function updateLiveTranscript(m){
 const list=document.getElementById('transcript-list');
 if(!list)return;
 const bottom=list.scrollHeight-list.scrollTop-list.clientHeight<80;
 const rows=m.rows||[];
 const prevCount=Number(list.dataset.committedCount||'-1');
 const sessionChanged=list.dataset.sessionId!==String(m.id||'');

 if(sessionChanged||prevCount<0||rows.length<prevCount){
  list.innerHTML=rows.length?rows.map(([sec,t])=>`<div class="transcript-row"><span class="timestamp">[${ts(Number(sec)||0)}]</span><p>${esc(t)}</p></div>`).join(''):'';
  list.dataset.sessionId=String(m.id||'');
  list.dataset.committedCount=String(rows.length);
 }else if(rows.length>prevCount){
  const emptyHint=list.querySelector('.muted-block');
  if(emptyHint)emptyHint.remove();
  const draftWrap=list.querySelector('#transcript-draft-wrap');
  const frag=document.createElement('div');
  frag.innerHTML=rows.slice(prevCount).map(([sec,t])=>`<div class="transcript-row transcript-row-new"><span class="timestamp">[${ts(Number(sec)||0)}]</span><p>${esc(t)}</p></div>`).join('');
  while(frag.firstChild){
   if(draftWrap)list.insertBefore(frag.firstChild,draftWrap);
   else list.appendChild(frag.firstChild);
  }
  list.dataset.committedCount=String(rows.length);
 }

 let draftWrap=list.querySelector('#transcript-draft-wrap');
 const activeDrafts=state.recording?(engine.previews||[]).filter(p=>p.text):[];
 if(activeDrafts.length){
  if(!draftWrap){
   draftWrap=document.createElement('div');
   draftWrap.id='transcript-draft-wrap';
   list.appendChild(draftWrap);
  }
  const emptyHint=list.querySelector('.muted-block');
  if(emptyHint)emptyHint.remove();
  draftWrap.innerHTML=activeDrafts.map(p=>`<div class="transcript-row transcript-draft"><span class="timestamp">[${ts(Number(p.start)||0)}]</span><p class="draft-live-text">${esc(p.text)}<span class="live-typing-cursor" aria-hidden="true"></span><span class="draft-live-pill"><span class="live-wave-dots" aria-hidden="true"><span></span><span></span><span></span></span>Mengetik langsung</span></p></div>`).join('');
 }else if(state.recording&&!rows.length){
  if(!draftWrap){
   draftWrap=document.createElement('div');
   draftWrap.id='transcript-draft-wrap';
   list.appendChild(draftWrap);
  }
  draftWrap.innerHTML=`<div class="transcript-row transcript-draft listening-placeholder"><span class="timestamp">[00:00]</span><p class="draft-live-text"><span class="draft-live-pill"><span class="live-wave-dots" aria-hidden="true"><span></span><span></span><span></span></span>Mendengarkan suara…</span></p></div>`;
 }else if(draftWrap){
  draftWrap.remove();
 }

 if(!rows.length&&!state.recording&&!list.querySelector('.muted-block')){
  list.innerHTML=`<p class="muted-block">Belum ada transkrip untuk sesi ini.</p>`;
 }

 if(bottom)list.scrollTop=list.scrollHeight;
 const head=document.querySelector('.transcript-pane .pane-head .small');if(head)head.textContent=rows.length+' bagian';
}
async function startRecording(){
 if(!engine.ready)return alertError('Aplikasi belum siap');
 if(engine.state!=='idle'||state.recordStarting)return toast('Perekaman sebelumnya belum selesai.');
 if(!engine.modelReady&&!safeStore.get('notelySetupComplete')&&!engine.currentJob){
  toast('Menyiapkan model AI transkripsi... Mohon tunggu sejenak.');
  try{await activateSavedModel();}catch(e){showWizard();}
  return;
 }
 if(!engine.selectedSpeaker){
  try{await findDevices();}catch{}
 }
 if(!engine.selectedSpeaker)return toast('Speaker belum tersedia. Buka Pengaturan → Rekaman.');
 state.recordStarting=true;
 try{
  const title='Rekaman '+new Date().toLocaleString('id-ID',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  const opts={title,folder:state.folderFilter&&state.folderFilter!=='all'?state.folderFilter:'',model:choiceIds[state.settings.model]||choiceIds['maleo-turbo'],gpu:engine.preferCuda?'Otomatis':'CPU',language:state.settings.language==='en'?'Inggris':'Indonesia',speaker:engine.selectedSpeaker.index,livePreview:Boolean(state.settings.livePreview)};
  if(engine.selectedMic!==null)opts.microphone=engine.selectedMic;
  const res=await api('/start',opts);
  state.recording=true;engine.state='recording';state.started=Date.now();state.recordSeconds=0;
  const m={id:res.session,title,when:new Date().toLocaleString('id-ID'),rows:[],summary:null,context:'',type:'Lokal'};
  meetings.push(m);state.selected=m.id;state.page='notes';state.noteTab='transcript';engine.previews=[];render();
  if(native())await native()('set_busy_guard',{value:true}).catch(()=>{});
  state.recordTimer=setInterval(()=>{const t=document.getElementById('demo-timer');if(t)t.textContent=ts(Math.floor((Date.now()-state.started)/1000));},1000);
  toast('Perekaman dimulai. Suara speaker sedang direkam.');
 }catch(e){alertError(e);}finally{state.recordStarting=false;}
}
const originalStrip=appStrip;
appStrip=function(){const base=originalStrip();
 if(engine.state!=='stopping')return base;
 return base.replace('</div>',' <button class="button small" data-action="finish-partial" title="Simpan audio lengkap meskipun transkrip belum selesai">Simpan audio & teks sementara</button></div>');
};
async function savePartial(){
 try{await api('/finish-partial',{});toast('Menyimpan audio asli dan teks yang telah selesai.');}
 catch(e){alertError(e);}
}
async function stopRecording(){
 if(!state.recording)return;
 try{await api('/stop',{});state.recording=false;clearInterval(state.recordTimer);engine.state='stopping';render();
 toast('Audio dihentikan. Menyelesaikan transkrip, mohon tunggu.');}
 catch(e){alertError(e);}
}
async function generateRealSummary(){
 if(state.summaryLoading||state.summarySubmitting||document.querySelector('[data-action="confirm-real-summary"]'))return;
 if(engine.state!=='idle')return toast('Selesaikan perekaman terlebih dahulu.');
 const m=getMeeting();if(m.id==='empty'||!m.rows.length)return toast('Transkrip masih kosong.');
 const provider=state.settings.provider;const online=provider!=='ollama';
 if(online&&!state.apiKey.trim()){state.page='settings';state.tab='summary';render();return toast('Masukkan API key di Pengaturan → Ringkasan AI.');}
 if(online){modal('Kirim transkrip ke '+providers[provider].name+'?',
  'Untuk membuat ringkasan, isi transkrip akan dikirim ke penyedia AI yang Anda pilih. Audio asli tidak dikirim.',
  [['Batal','close-modal',''],['Setuju & ringkas','confirm-real-summary','accent']]);
 document.querySelector('[data-action="confirm-real-summary"]')?.focus();return;}
 await confirmRealSummary();
}
async function reprocessAudio(){
 if(!engine.modelReady&&!safeStore.get('notelySetupComplete')&&!engine.currentJob){
  toast('Menyiapkan model AI transkripsi... Mohon tunggu sejenak.');
  try{await activateSavedModel();}catch(e){showWizard();}
  return;
 }
 const m=getMeeting();if(!m?.id||m.id==='empty')return;
 try{const j=await api('/reprocess',{session:m.id,model:choiceIds[state.settings.model],gpu:engine.preferCuda?'Otomatis':'CPU'});engine.transcribeJob=j.job;toast('Memproses audio dengan model yang dipilih…');}
 catch(e){alertError(e);}
}
function promptSelectTranscriptionModel(id){
 const m=models.find(x=>x.id===id);
 if(!m||!choiceIds[id])return;
 if(engine.state!=='idle')return toast('Hentikan dan selesaikan rekaman terlebih dahulu.');
 if(engine.transcriptionDownloadJob||(engine.currentJob&&!engine.backgroundWarmup))return toast('Tunggu proses model transkripsi yang sedang berjalan selesai.');
 if(state.settings.model===id&&m.installed)return toast(m.name+' sudah menjadi model aktif.');
 state.pendingTranscriptionModel=id;
 if(!m.installed){
  return modal('Ganti & unduh model transkripsi?',
   `Yakin ingin mengganti ke <strong>${esc(m.name)}</strong>?<br><br>Model ini belum terpasang di komputer Anda sehingga Notely perlu mengunduh sekitar <strong>${esc(m.size)}</strong>. Anda dapat membatalkan unduhan kapan saja jika ingin menghemat kuota.`,
   [['Batal','close-modal',''],['Ya, ganti & unduh','confirm-choose-model','accent']]);
 }
 return modal('Ganti model transkripsi?',
  `Model <strong>${esc(m.name)}</strong> sudah terpasang di komputer Anda (tidak perlu mengunduh ulang). Yakin ingin mengganti model transkripsi aktif sekarang?`,
  [['Batal','close-modal',''],['Ya, ganti model','confirm-choose-model','accent']]);
}
function promptDownloadTranscriptionModel(id){
 const m=models.find(x=>x.id===id);
 if(!m||!choiceIds[id])return;
 if(engine.transcriptionDownloadJob||(engine.currentJob&&!engine.backgroundWarmup))return toast('Satu proses model transkripsi sedang berjalan.');
 state.pendingDownloadTranscription=id;
 return modal('Unduh model transkripsi?',
  `Yakin ingin mengunduh <strong>${esc(m.name)}</strong> (sekitar <strong>${esc(m.size)}</strong>) ke penyimpanan lokal? Anda dapat membatalkan kapan saja dan file sementara akan langsung dihapus.`,
  [['Batal','close-modal',''],['Ya, unduh','confirm-download-transcription','accent']]);
}
async function cancelActiveDownload(jobId){
 try{
  const res=await api('/download/cancel',{job:jobId||''});
  if(res.cancelled){
   toast('Membatalkan unduhan & menghapus file sementara…');
  }else{
   toast('Tidak ada unduhan aktif yang dapat dibatalkan.');
  }
 }catch(e){alertError('Gagal membatalkan unduhan: '+e.message);}
}
async function selectTranscriptionModel(id){
 const m=models.find(x=>x.id===id);
 if(!m||!choiceIds[id])return;
 if(engine.state!=='idle')return toast('Hentikan dan selesaikan rekaman terlebih dahulu.');
 if(engine.transcriptionDownloadJob||(engine.currentJob&&!engine.backgroundWarmup))return toast('Tunggu proses model transkripsi yang sedang berjalan selesai.');
 engine.backgroundWarmup=false;
 const prevModel=state.settings.model;
 state.previousTranscriptionModel=prevModel!==id?prevModel:'';
 state.settings.model=id;persistSettings();engine.modelReady=false;
 if(state.page==='settings'&&state.tab==='transcription')refreshPage();
 if(!engine.ready)return toast('Pilihan model disimpan.');
 try{
  if(!await ensureModelStorage())return;
  const useGpu=(engine.preferCuda&&engine.hasNvidia&&engine.cudaDownloaded)?'Otomatis':'CPU';
  const res=await api('/model/prepare',{model:choiceIds[id],gpu:useGpu});
  engine.currentJob=res.job;
  if(!m.installed&&typeof beginTranscriptionDownload==='function')beginTranscriptionDownload(res.job,id);
  toast(m.installed?`Beralih ke ${m.name}…`:`Mengunduh dan menyiapkan ${m.name}…`);
 }catch(e){
  if(state.previousTranscriptionModel){state.settings.model=state.previousTranscriptionModel;state.previousTranscriptionModel='';persistSettings();}
  alertError('Gagal mengganti model: '+e.message);
  if(state.page==='settings'&&state.tab==='transcription')refreshPage();
 }
}
async function downloadTranscriptionModel(id){
 const m=models.find(x=>x.id===id);
 if(!m||!choiceIds[id])return;
 if(engine.currentJob||engine.transcriptionDownloadJob)return toast('Satu proses model transkripsi sedang berjalan.');
 try{
  if(!await ensureModelStorage())return;
  const res=await api('/transcription/download',{model:choiceIds[id]});
  engine.transcriptionDownloadJob=res.job;
  if(typeof beginTranscriptionDownload==='function')beginTranscriptionDownload(res.job,id);
  toast(`Mengunduh ${m.name} di latar belakang…`);
 }catch(e){alertError('Unduhan gagal: '+e.message);}
}
async function downloadOllama(){
 if(state.settings.provider!=='ollama')return;
 const model=state.settings.summaryModel;
 if(engine.ollamaJob)return toast('Satu model sedang diunduh.');
 try{if(!await ensureModelStorage())return;const j=await api('/ollama/pull',{model});engine.ollamaJob=j.job;
  if(typeof beginDownload==='function')beginDownload(j.job,model);
  toast('Notely menyiapkan mesin AI dan model '+model+' secara otomatis…');}
 catch(e){alertError('Persiapan AI lokal gagal: '+e.message);}
}
async function refreshProviderModels(){
 try{
  const which=state.settings.provider;
  if(which==='ollama'&&typeof loadLocalCatalog==='function')return loadLocalCatalog();
  if(which!=='ollama'&&!state.apiKey.trim())return toast('Masukkan API key terlebih dahulu.');
  const data=await api('/provider/models',{provider:which,apiKey:state.apiKey,endpoint:state.settings.endpoint||''});
  if(!data.models?.length)throw Error('Model tidak ditemukan di akun ini.');
  providers[which].options=data.models.map(s=>[s,s]);
  state.settings.providerModels={...(state.settings.providerModels||{}),[which]:data.models};
  if(!data.models.includes(state.settings.summaryModel))state.settings.summaryModel=data.models[0];
  persistSettings();refreshPage();toast(data.models.length+' model tersedia dari '+providers[which].name+'.');
 }catch(e){alertError(e);}
}
async function confirmRealSummary(){
 if(state.summaryLoading||state.summarySubmitting)return;
 state.summarySubmitting=true;
 closeModal();const m=getMeeting();const sentInstructions=m.instructions||'';
 const model=state.settings.customModel?.trim()&&state.settings.summaryModel==='custom'?state.settings.customModel:state.settings.summaryModel;
 try{const result=await api('/summary',{session:m.id,provider:state.settings.provider,model,apiKey:state.apiKey,geminiFallback:state.settings.geminiFallback!==false,context:'',instructions:sentInstructions,endpoint:state.settings.endpoint||''});
  if(m.instructions===sentInstructions)m.instructions='';
  engine.summaryJob=result.job;engine.summarySession=m.id;engine.summaryStarted=Date.now();engine.summaryLastText=Date.now();engine.summaryPreview='';engine.summaryStream=null;state.summaryLoading=true;state.noteTab='summary';state.promptOpen=false;state.summaryError='';toast('AI sedang membuat ringkasan…');refreshPage();
 }catch(e){alertError(e);}finally{state.summarySubmitting=false;}
}
async function cancelSummary(){
 if(!engine.summaryJob)return;
 try{await api('/summary/cancel',{});
  engine.summaryJob='';state.summaryLoading=false;engine.summaryPreview='';engine.summaryStream=null;
  toast('Ringkasan dibatalkan.');refreshPage();
 }catch(e){alertError(e);}
}
/* Safe read-only markdown renderer (keeps escaped HTML). */
function summaryPaperReal(m){
 if(!m.realSummary){return `<div class="summary-empty"><div class="empty-icon">${icon('file')}</div><h3>Belum ada ringkasan</h3><p>Pilih AI lokal atau layanan API untuk merangkum transkrip ini.</p><button class="button accent" data-action="generate-summary" ${state.recording?'disabled':''}>${icon('spark')} Buat ringkasan AI</button></div>`;}
 return '<article class="summary-paper real-summary">'+renderSummaryMarkdown(m.realSummary)+'</article>';
}
summaryPaper=summaryPaperReal;
/* Match approved v2.1 layout while wiring the real engine. */
/* Add re-transcribe action while preserving approved split-panel UI. */
const originalSummaryTab=summaryTab;
summaryTab=function(){const html=originalSummaryTab();
 if(state.settings.provider!=='ollama')return html;
 return html.replace('<div class="space-between" style="margin-top:20px">',
 `<div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap"><button class="button" data-action="download-ollama-model">${icon('download')} Unduh model Ollama</button><button class="button" data-action="ollama-gpu-test">${icon('cpu')} Tes GPU Ollama</button></div><p class="field-help" style="margin-top:7px">Tes menjalankan inferensi singkat dengan model pilihan, lalu memeriksa alokasi VRAM dari runtime Ollama. Model harus sudah diunduh.</p><div class="space-between" style="margin-top:20px">`);
};
let ollamaGpuTestRunning=false;
async function testOllamaGpu(){
 if(ollamaGpuTestRunning)return;
 if(engine.state!=='idle')return toast('Selesaikan perekaman atau proses aktif terlebih dahulu.');
 const model=state.settings.summaryModel;
 ollamaGpuTestRunning=true;toast('Menjalankan tes singkat Ollama dan memeriksa alokasi GPU…');
 try{
  const r=await api('/ollama/gpu-test',{model});
  const fmt=n=>{if(!Number.isFinite(Number(n))||Number(n)<=0)return '0 B';const u=['B','KB','MB','GB'];let v=Number(n),i=0;while(v>=1024&&i<u.length-1){v/=1024;i++;}return v.toFixed(i?1:0)+' '+u[i];};
  const models=(r.models||[]).map(m=>`<li><strong>${esc(m.name)}</strong>: ${esc(m.processor)}; VRAM ${esc(fmt(m.vramBytes))} dari ukuran model ${esc(fmt(m.sizeBytes))}${m.contextLength?`; konteks ${esc(m.contextLength)} token`:''}.</li>`).join('')||'<li>Tidak ada model aktif yang dilaporkan.</li>';
  const devices=r.nvidia?.devices||[];
  const deviceHtml=devices.length?devices.map(g=>`<li>${esc(g.name)}; driver ${esc(g.driver)}; GPU ${g.utilizationPercent===null?'tidak diketahui':esc(g.utilizationPercent+'%')}; VRAM ${g.memoryUsedMiB===null?'?':esc(g.memoryUsedMiB+' MiB')} / ${g.memoryTotalMiB===null?'?':esc(g.memoryTotalMiB+' MiB')}; suhu ${g.temperatureC===null?'?':esc(g.temperatureC+'°C')}.</li>`).join(''):`<li>${esc(r.nvidia?.message||'Telemetri NVIDIA tidak tersedia.')}</li>`;
  const labels={GPU:'GPU aktif: model dimuat hampir seluruhnya di VRAM.', 'CPU + GPU':'GPU aktif sebagian: model memakai VRAM dan RAM/CPU.', CPU:'Model terdeteksi berjalan di CPU, bukan VRAM.', idle:'Tes selesai, tetapi tidak ada model aktif.', unknown:'Status GPU belum dapat dipastikan.'};
  const message=labels[r.processor]||r.message||'Status tidak diketahui.';
  const html=`<p><strong>${esc(message)}</strong></p><p>Versi Ollama Notely: ${esc(r.version||'tidak diketahui')}</p><h3>Penempatan model menurut Ollama</h3><ul>${models}</ul><h3>Telemetri NVIDIA</h3><ul>${deviceHtml}</ul><p class="field-help">Jika model tercatat CPU, periksa driver NVIDIA dan buka file log untuk melihat alasan backend CUDA gagal dimuat. Grafik Task Manager harus menggunakan CUDA/Compute, bukan hanya 3D.</p><p class="field-help">Log: ${esc(r.logPath||'tidak tersedia')}</p>`;
  modal('Hasil tes GPU Ollama',html,[['Tutup','close-modal','']]);
 }catch(e){modal('Tes GPU Ollama gagal',`<p>${esc(e.message||e)}</p><p>Pastikan mesin Ollama terpasang, model sudah diunduh, dan driver NVIDIA kompatibel.</p>`,[['Tutup','close-modal','']]);}
 finally{ollamaGpuTestRunning=false;}
}
const prototypeClick=handleClick;
handleClick=function(action,id){
 if(action==='ask-demo'||action==='start-demo')return startRecording();
 if(action==='stop-demo')return stopRecording();
 if(action==='finish-partial')return savePartial();
 if(action==='generate-summary')return generateRealSummary();
 if(action==='cancel-summary')return cancelSummary();
 if(action==='reprocess-audio')return reprocessAudio();
 if(action==='choose-storage')return chooseModelStorage().catch(alertError);
 if(action==='test-provider')return testProvider();
 if(action==='save-ai')return saveApiKey().then(()=>{persistSettings();toast('API key dan pengaturan disimpan di komputer ini.');}).catch(alertError);
 if(action==='delete-local'){state.deleteModel=id;return modal('Hapus model lokal?',esc(id)+' akan dihapus dari penyimpanan Notely.',['Batal','Hapus'].map((v,i)=>[v,i?'confirm-delete-local':'close-modal',i?'accent':'']));}
 if(action==='confirm-delete-local'){closeModal();return api('/ollama/delete',{model:state.deleteModel}).then(()=>loadLocalCatalog()).then(()=>toast('Model dihapus.')).catch(alertError);}
 if(action==='delete-transcription'){
  const m=models.find(x=>x.id===id);state.deleteTranscriptionModel=id;
  return modal('Hapus model transkripsi?',`<strong>${esc(m?.name||id)}</strong> akan dihapus dari penyimpanan lokal Notely. Anda bisa mengunduhnya lagi kapan saja.`,[['Batal','close-modal',''],['Hapus','confirm-delete-transcription','danger']]);
 }
 if(action==='confirm-delete-transcription'){
  closeModal();const delId=state.deleteTranscriptionModel;const m=models.find(x=>x.id===delId);
  return api('/transcription/delete',{model:choiceIds[delId]}).then(()=>{
   if(m)m.installed=false;
   if(state.settings.model===delId)engine.modelReady=false;
   if(typeof loadTranscriptionSizes==='function')loadTranscriptionSizes(true);
   toast('Model transkripsi dihapus.');
  }).catch(alertError);
 }
 if(action==='download-transcription')return promptDownloadTranscriptionModel(id);
 if(action==='confirm-download-transcription'){closeModal();return downloadTranscriptionModel(state.pendingDownloadTranscription);}
 if(action==='confirm-choose-model'){closeModal();return selectTranscriptionModel(state.pendingTranscriptionModel);}
 if(action==='ai-connection')return refreshProviderModels();
 if(action==='download-ollama-model')return downloadOllama();
 if(action==='ollama-gpu-test')return testOllamaGpu();
 if(action==='confirm-real-summary')return confirmRealSummary();
 if(action==='open-note')return loadSession(id).catch(alertError);
 if(action==='import-audio')return showAudioImport();
 if(action==='desktop-only')return native()('open_storage').catch(alertError);
 if(action==='recording-info')return native()('open_storage').catch(alertError);
 if(action==='choose-model')return promptSelectTranscriptionModel(id);
 if(action==='about')return modal('Tentang Notely Desktop','Notely adalah aplikasi transkripsi dan ringkasan rekaman lokal. Pilih model saat penyiapan awal. Pastikan Anda memiliki izin perekaman dari pihak yang relevan.',[['Tutup','close-modal','']]);
 if(action==='quick-menu')return showWizard();
 return prototypeClick(action,id);
};
/* Overwrite prototype setting text, not user data. */
let oldRender=render;
render=function(){oldRender();applyDeviceDropdown();};
function applyDeviceDropdown(){
 const list=document.querySelector('select[data-setting="device"]');if(list&&engine.speakers?.length){
  list.innerHTML=engine.speakers.map(x=>`<option value="${x.index}">${esc(x.name)}</option>`).join('');
  list.value=String(engine.selectedSpeaker?.index??engine.speakers[0].index);
 }
 const mic=document.querySelector('select[data-setting="mic"]');if(mic&&engine.microphones?.length){mic.innerHTML='<option value="none">Tidak merekam mikrofon</option>'+engine.microphones.map(x=>`<option value="${x.index}">${esc(x.name)}</option>`).join('');mic.value=engine.selectedMic===null?'none':String(engine.selectedMic);}
}
document.addEventListener('change',e=>{
 if(e.target.dataset.setting==='device'&&engine.speakers){engine.selectedSpeaker=engine.speakers.find(x=>x.index===Number(e.target.value))||engine.selectedSpeaker;}
 if(e.target.dataset.setting==='mic'){engine.selectedMic=e.target.value==='none'?null:Number(e.target.value);}
});
/* Override previous preview-only audio input action before it executes. */
document.getElementById('audio-file').replaceWith(document.getElementById('audio-file').cloneNode(true));
 function buildWizardTranscriptionOptions(){
  const groups=[
   {key:'id',label:'Bahasa Indonesia — Rekomendasi'},
   {key:'multi-light',label:'Multibahasa — Ringan & Seimbang'},
   {key:'multi-pro',label:'Multibahasa — Akurasi Tinggi (GPU)'}
  ];
  return groups.map(g=>{
   const items=models.filter(m=>(m.category||m.group)===g.key);
   if(!items.length)return '';
   return `<optgroup label="${esc(g.label)}">${items.map(m=>`<option value="${esc(m.id)}" ${m.id===state.settings.model?'selected':''}>${esc(m.name)} · ${esc(m.size)}</option>`).join('')}</optgroup>`;
  }).join('');
 }
 function buildWizardSummaryOptions(providerId){
  if(providerId==='ollama'&&typeof localCatalog!=='undefined'&&Array.isArray(localCatalog.models)&&localCatalog.models.length){
   const groups=[
    {key:'light',label:'Ringan & Cepat — Laptop RAM 4–8 GB'},
    {key:'balanced',label:'Seimbang — Rekomendasi (RAM 8–16 GB)'},
    {key:'flagship',label:'Paling Cerdas — PC Kuat (RAM 16 GB+)'}
   ];
   return groups.map(g=>{
    const items=localCatalog.models.filter(m=>m.category===g.key);
    if(!items.length)return '';
    return `<optgroup label="${esc(g.label)}">${items.map(m=>`<option value="${esc(m.id)}" ${m.id===state.settings.summaryModel?'selected':''}>${esc(m.name)} · ${esc(typeof sizeLabel==='function'?sizeLabel(m):'')}</option>`).join('')}</optgroup>`;
   }).join('');
  }
  return (providers[providerId]?.options||[]).map(([key,label])=>`<option value="${esc(key)}" ${key===state.settings.summaryModel?'selected':''}>${esc(label)}</option>`).join('');
 }
 function showWizard(){
  if(document.getElementById('setup-wizard'))return;
  if(engine.deviceChecked&&!engine.hasNvidia&&state.settings.model==='maleo-turbo')state.settings.model='maleo-small';
  const root=document.createElement('div');root.id='setup-wizard';root.innerHTML=`<div class="wizard-card" role="dialog" aria-modal="true" aria-label="Persiapan awal Notely">
  <div id="wizard-welcome" class="wizard-stage"><img class="wizard-logo" src="assets/notely.svg" alt="Notely"><span class="wizard-overline">NOTELY / SELAMAT DATANG</span><h2>Semua hal penting, dalam satu catatan.</h2><p>Rekam, transkripsikan, dan buat ringkasan dengan AI pilihan Anda.</p>
  <div class="wizard-benefits"><div>◈ &nbsp; Rekaman dan transkrip tersimpan di komputer Anda</div><div>◈ &nbsp; Model bahasa Indonesia yang bisa dipakai offline</div><div>◈ &nbsp; Unduh hanya komponen yang diperlukan</div></div>
  <button class="button accent wizard-primary" id="wizard-start" ${engine.deviceChecked?'':'disabled'}>${engine.deviceChecked?'Mulai persiapan':'Memeriksa perangkat…'} <span aria-hidden="true">→</span></button></div>
  <div id="wizard-settings" class="wizard-stage" hidden><img class="wizard-logo" src="assets/notely.svg" alt="Notely"><span class="wizard-overline">LANGKAH 1 DARI 2 / PILIH MODEL</span><h2>Sesuaikan Notely</h2><p>Model sudah dikelompokkan berdasarkan kebutuhan &amp; kemampuan laptop Anda. Bisa diganti kapan saja di Pengaturan.</p>
  <div class="wizard-model-grid"><div class="wizard-field-group"><label for="wizard-model">Model untuk transkripsi</label><select id="wizard-model">${buildWizardTranscriptionOptions()}</select>
  <div class="wizard-model-hint" id="wizard-model-hint"></div>
  <p class="wizard-note" id="wizard-gpu-note">${esc(window.__notelyGpuStatus||'Mendeteksi GPU NVIDIA secara otomatis…')}</p>
  <label class="wizard-gpu-choice"><input id="wizard-use-cuda" type="checkbox" ${engine.hasNvidia?'checked':'disabled'}> Gunakan percepatan NVIDIA CUDA (jika tersedia)</label><p class="wizard-note">Komponen CUDA membutuhkan unduhan dan ruang penyimpanan tambahan. Jika tidak tersedia, mode CPU tetap bisa dipilih.</p>
  </div><div class="wizard-field-group"><label for="wizard-provider">Ringkasan AI</label><select id="wizard-provider">${Object.entries(providers).map(([id,p])=>`<option value="${id}" ${id===state.settings.provider?'selected':''}>${esc(p.name)} — ${id==='ollama'?'Lokal':'Online (API key)'}</option>`).join('')}</select>
  <label for="wizard-summary-model">Model untuk ringkasan</label><select id="wizard-summary-model"></select>
  <div class="wizard-model-hint" id="wizard-summary-hint"></div>
  <div id="wizard-key-area"><label>API key (bisa diisi nanti)</label><input id="wizard-api-key" class="control-select" type="password" placeholder="Kunci pribadi penyedia AI" autocomplete="off"></div>
  <p class="wizard-note">AI online memerlukan API key.</p></div></div>
  
  <div class="wizard-actions"><button class="button accent" id="wizard-install">Unduh & siapkan model</button></div></div>
  <div id="wizard-download" class="wizard-stage" hidden><img class="wizard-logo" src="assets/notely.svg" alt="Notely"><span class="wizard-overline">LANGKAH 2 DARI 2 / PERSIAPAN KOMPONEN</span><h2>Menyiapkan Notely</h2><p>Unduhan diproses secara lokal. Jangan tutup aplikasi sampai persiapan selesai.</p>
  <div class="wizard-download-item"><strong>Mesin transkripsi</strong><span>Maleo / Whisper</span></div>
  <div class="wizard-download-item"><strong>Percepatan NVIDIA</strong><span>Hanya saat diperlukan</span></div>
  <div class="wizard-progress-track"><div id="wizard-progress-bar"></div></div>
  <div id="wizard-status" class="wizard-status" role="status" aria-live="polite">Menunggu persiapan…</div>
  <div class="wizard-actions"><button class="button" id="wizard-back" type="button">Kembali</button><button class="button accent" id="wizard-finish" disabled>Selesai & buka Notely</button></div></div></div>`;
  document.body.appendChild(root);
  if(typeof loadTranscriptionSizes==='function')loadTranscriptionSizes();
  const stages=['wizard-welcome','wizard-settings','wizard-download'];
  const stage=(name)=>stages.forEach(x=>root.querySelector('#'+x).hidden=(x!==name));
  function updateWizardModelHint(){
   const box=root.querySelector('#wizard-model-hint');
   const m=models.find(x=>x.id===state.settings.model)||models[0];
   if(!box||!m)return;
   const catClass=m.category==='multi-pro'?'cat-flagship':m.category==='multi-light'?'cat-balanced':'cat-light';
   box.innerHTML=`<div class="wizard-hint-head"><span class="category-tag ${catClass}">${esc(m.catLabel||m.quality)}</span><span class="wizard-hint-hw">${esc(m.hwRec||'CPU / GPU')}</span></div><p>${esc(m.setupNote||m.hint)}</p>`;
  }
  function updateWizardSummaryHint(){
   const box=root.querySelector('#wizard-summary-hint');
   if(!box)return;
   const id=state.settings.provider;
   if(id==='ollama'&&typeof localCatalog!=='undefined'){
    const m=(localCatalog.models||[]).find(x=>x.id===state.settings.summaryModel);
    if(m){
     const catLabel=m.category==='flagship'?'Paling Cerdas':m.category==='balanced'?'Seimbang':'Ringan & Cepat';
     const catClass=m.category==='flagship'?'cat-flagship':m.category==='balanced'?'cat-balanced':'cat-light';
     box.innerHTML=`<div class="wizard-hint-head"><span class="category-tag ${catClass}">${esc(catLabel)}</span><span class="wizard-hint-hw">RAM ${esc(m.ramRec||'8 GB')} · VRAM ${esc(m.vramRec||'4 GB')}</span></div><p>${esc(m.description)}</p>`;
     box.hidden=false;return;
    }
   }
   box.innerHTML=`<div class="wizard-hint-head"><span class="category-tag cat-balanced">Online API</span><span class="wizard-hint-hw">Tidak memakai RAM/GPU</span></div><p>Diproses melalui server ${esc(providers[id]?.name||'AI')} menggunakan API key Anda.</p>`;
   box.hidden=false;
  }
  root.querySelector('#wizard-start').addEventListener('click',()=>stage('wizard-settings'));
  root.querySelector('#wizard-back').addEventListener('click',()=>{
    if(engine.currentJob||engine.cudaJob)return;
    root.querySelector('#wizard-install').disabled=false;stage('wizard-settings');
  });
  root.querySelector('#wizard-model').addEventListener('change',e=>{state.settings.model=e.target.value;persistSettings();engine.modelReady=false;updateWizardModelHint();});
  function renderWizardProvider(){
   const id=state.settings.provider;
   state.apiKey=state.savedKeys?.[id]||'';root.querySelector('#wizard-api-key').value=state.apiKey;
   root.querySelector('#wizard-summary-model').innerHTML=buildWizardSummaryOptions(id);
   root.querySelector('#wizard-key-area').hidden=id==='ollama';
   updateWizardSummaryHint();
  }
  root.querySelector('#wizard-provider').addEventListener('change',e=>{state.settings.provider=e.target.value;state.settings.summaryModel=providers[e.target.value].options[0][0];persistSettings();renderWizardProvider();});
  root.querySelector('#wizard-summary-model').addEventListener('change',e=>{state.settings.summaryModel=e.target.value;persistSettings();updateWizardSummaryHint();});
  root.querySelector('#wizard-api-key').value=state.apiKey;
  root.querySelector('#wizard-api-key').addEventListener('input',e=>{state.apiKey=e.target.value;});
  updateWizardModelHint();
  renderWizardProvider();
 root.querySelector('#wizard-install').addEventListener('click',async ()=>{
  engine.preferCuda=Boolean(root.querySelector('#wizard-use-cuda')?.checked)&&engine.hasNvidia;
  if(!engine.preferCuda&&state.settings.model==='maleo-turbo'){
    state.settings.model='maleo-small';root.querySelector('#wizard-model').value='maleo-small';persistSettings();
    root.querySelector('#wizard-status').textContent='CPU dipilih. Model dialihkan ke Maleo Indonesian Small untuk performa lebih sesuai.';
  }
  if(!await ensureModelStorage())return;
  await saveApiKey();
  const b=root.querySelector('#wizard-install');b.disabled=true;stage('wizard-download');
  root.querySelector('#wizard-status').textContent='Menyiapkan model. Jangan tutup aplikasi hingga selesai…';
  try{
   if(engine.preferCuda&&!engine.cudaDownloaded){
     const job=await api('/cuda/prepare',{});engine.cudaJob=job.job;
     root.querySelector('#wizard-status').textContent='Mengunduh pustaka resmi NVIDIA dan memverifikasi checksum…';
   }else{
     const response=await api('/model/prepare',{model:choiceIds[state.settings.model],gpu:engine.preferCuda?'Otomatis':'CPU'});
     engine.currentJob=response.job;
   }
  }
  catch(e){root.querySelector('#wizard-status').textContent='Gagal: '+e.message;b.disabled=false;}
 });
 root.querySelector('#wizard-finish').addEventListener('click',()=>{
  if(!engine.modelReady)return;
  safeStore.set('notelySetupComplete',true);root.remove();state.page='home';render();toast('Notely siap. Pilih Mulai Rekam untuk memulai.');
 });
}
if(native()){startup().catch(alertError);}else{window.__notelyStatus='Pratinjau desain (tanpa mesin audio)';render();}

async function saveApiKey(){
 if(state.settings.provider==='ollama')return;
 await api('/credentials/save',{provider:state.settings.provider,apiKey:state.apiKey});
 state.savedKeys={...(state.savedKeys||{}),[state.settings.provider]:state.apiKey};
}
async function chooseModelStorage(){
 if(!native())throw Error('Pemilihan folder tersedia dalam aplikasi desktop.');
 const folder=await native()('choose_model_folder');if(!folder)return false;
 const data=await api('/storage/select',{folder});state.storageMessage='Memindahkan model…';refreshPage();return true;
}
async function ensureModelStorage(){
 const data=await api('/preferences',{});state.modelStorage=data.modelRoot||'';
 if(data.storageError)throw Error(data.storageError);
 if(data.storageReady===false){toast('Model sedang dipindahkan/disiapkan otomatis. Lihat progres di Pengaturan.');return false;}
 if(!state.modelStorage)throw Error('Folder model belum siap. Periksa Penyimpanan model di Pengaturan.');
 return true;
}
async function testProvider(){
 const model=state.settings.summaryModel==='custom'?state.settings.customModel:state.settings.summaryModel;
 toast('Menguji respons model dengan pesan singkat…');
 try{await saveApiKey();const r=await api('/provider/test',{provider:state.settings.provider,model,apiKey:state.apiKey,endpoint:state.settings.endpoint||''});toast(r.message);}catch(e){modal('Tes AI belum berhasil',esc(e.message),[['Tutup','close-modal','']]);}
}

const reportedStorageJobs=new Set();
function updateStorageProgress(jobs){
 for(const [id,job] of Object.entries(jobs)){
  if(job.kind!=='storage')continue;
  if(job.status==='running')state.storageMessage=job.message;
  else if(!reportedStorageJobs.has(id)){
   reportedStorageJobs.add(id);
   if(job.status==='done'){
    state.modelStorage=job.result?.modelRoot||state.modelStorage;
    state.storageMessage=job.result?.warning||'Model siap di '+state.modelStorage;
   }else{state.storageMessage=job.message;alertError(job.message);}
   if(state.page==='settings')refreshPage();
  }
 }
 const el=document.getElementById('storage-progress');if(el)el.textContent=state.storageMessage||'';
}
document.addEventListener('input',e=>{if(e.target.id==='summary-instructions')getMeeting().instructions=e.target.value;});
