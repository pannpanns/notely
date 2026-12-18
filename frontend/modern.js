/* Focused desktop views. All download metrics originate in the engine. */
'use strict';
state.noteTab='transcript';
const localCatalog={loading:false,loaded:false,connected:false,message:'Periksa model yang tersedia.',models:[
 {id:'qwen2.5:14b',name:'Qwen 2.5 (14B)',tier:'14B',category:'flagship',ramRec:'16 GB+',vramRec:'8–12 GB',sizeBytes:8990000000,sizeSource:'estimate',description:'Model cerdas kelas atas untuk analisis mendalam, pemahaman konteks luas, dan ringkasan sangat detail.'},
 {id:'deepseek-r1:14b',name:'DeepSeek-R1 (14B)',tier:'14B',category:'flagship',ramRec:'16 GB+',vramRec:'8–12 GB',sizeBytes:8990000000,sizeSource:'estimate',description:'Model penalaran (reasoning) mutakhir dengan pemikiran mendalam langkah-demi-langkah.'},
 {id:'qwen3:8b',name:'Qwen 3 (8B)',tier:'8B',category:'balanced',ramRec:'8–16 GB',vramRec:'5–6 GB',sizeBytes:5230000000,sizeSource:'estimate',description:'Generasi terbaru Qwen 3: sangat pintar & cepat untuk ringkasan Bahasa Indonesia mendalam di GPU 6 GB.'},
 {id:'gemma4:latest',name:'Google Gemma 4',tier:'E4B',category:'balanced',ramRec:'8–16 GB',vramRec:'6–8 GB',sizeBytes:6580000000,sizeSource:'estimate',description:'Model generasi tercanggih Google Gemma 4 dengan kecerdasan dan penalaran mutakhir.'},
 {id:'qwen2.5:7b',name:'Qwen 2.5 (7B)',tier:'7B',category:'balanced',ramRec:'8–16 GB',vramRec:'4–6 GB',sizeBytes:4680000000,sizeSource:'estimate',description:'Model terbaik untuk bahasa Indonesia dan ringkasan rekaman panjang yang sangat rinci.'},
 {id:'deepseek-r1:8b',name:'DeepSeek-R1 (8B)',tier:'8B',category:'balanced',ramRec:'8–16 GB',vramRec:'6–8 GB',sizeBytes:5230000000,sizeSource:'estimate',description:'Model penalaran cerdas DeepSeek-R1 yang dioptimalkan untuk perangkat laptop dan PC harian.'},
 {id:'gemma2:9b',name:'Google Gemma 2 (9B)',tier:'9B',category:'balanced',ramRec:'8–16 GB',vramRec:'6–8 GB',sizeBytes:5440000000,sizeSource:'estimate',description:'Model unggulan Google dengan akurasi dan penalaran mendalam.'},
 {id:'llama3.1:8b',name:'Meta Llama 3.1 (8B)',tier:'8B',category:'balanced',ramRec:'8–16 GB',vramRec:'6–8 GB',sizeBytes:4920000000,sizeSource:'estimate',description:'Model komprehensif Meta untuk analisis materi dan pemahaman konteks luas.'},
 {id:'qwen3:4b',name:'Qwen 3 (4B)',tier:'4B',category:'light',ramRec:'8 GB',vramRec:'3–4 GB',sizeBytes:2500000000,sizeSource:'estimate',description:'Rekomendasi utama Bahasa Indonesia: jauh lebih cepat & ringkas (~2,3 GB) namun tetap sangat cerdas.'},
 {id:'qwen3:1.7b',name:'Qwen 3 (1.7B)',tier:'1.7B',category:'light',ramRec:'4–8 GB',vramRec:'2 GB / iGPU',sizeBytes:1360000000,sizeSource:'estimate',description:'Model Qwen 3 super cepat (~1,3 GB) untuk ringkasan instan di laptop harian tanpa menunggu lama.'},
 {id:'gemma4:e2b',name:'Google Gemma 4 (E2B)',tier:'E2B',category:'light',ramRec:'8 GB',vramRec:'4 GB / iGPU',sizeBytes:4590000000,sizeSource:'estimate',description:'Versi efisien Google Gemma 4 untuk kinerja cepat dan hemat konsumsi daya laptop.'},
 {id:'gemma3:4b',name:'Google Gemma 3 (4B)',tier:'4B',category:'light',ramRec:'8 GB',vramRec:'3–4 GB',sizeBytes:3350000000,sizeSource:'estimate',description:'Model Google Gemma 3 yang sangat cerdas, penalaran tinggi, dan hemat ruang.'},
 {id:'llama3.2:3b',name:'Meta Llama 3.2 (3B)',tier:'3B',category:'light',ramRec:'4–8 GB',vramRec:'2–4 GB',sizeBytes:2020000000,sizeSource:'estimate',description:'Model generasi baru Meta: sangat cepat, cerdas, dan efisien untuk laptop.'},
 {id:'qwen3.5:4b',name:'Qwen 3.5 (4B)',tier:'4B',category:'light',ramRec:'8 GB',vramRec:'3–4 GB',sizeBytes:3400000000,sizeSource:'estimate',description:'Pilihan utama yang seimbang untuk merangkum materi dan rekaman harian.'},
 {id:'qwen3.5:2b',name:'Qwen 3.5 (2B)',tier:'2B',category:'light',ramRec:'4–8 GB',vramRec:'2–3 GB',sizeBytes:2700000000,sizeSource:'estimate',description:'Lebih hemat memori untuk laptop atau perangkat dengan RAM terbatas.'},
 {id:'qwen2.5:3b',name:'Qwen 2.5 (3B)',tier:'3B',category:'light',ramRec:'4–8 GB',vramRec:'2 GB / iGPU',sizeBytes:1900000000,sizeSource:'estimate',description:'Model stabil yang kompatibel untuk kebutuhan ringkasan standar.'},
 {id:'qwen2.5:1.5b',name:'Qwen 2.5 (1.5B)',tier:'1.5B',category:'light',ramRec:'4 GB',vramRec:'Terintegrasi / 1 GB+',sizeBytes:1000000000,sizeSource:'estimate',description:'Model ultra-ringan (~1 GB) untuk perangkat dengan sumber daya paling minim.'}
]};
const transfers=new Map();
const transferExpiry=new Map();
const dismissedTransfers=new Set();
let downloadsOpen=true;
function bytes(n){if(!Number.isFinite(n)||n<=0)return '0 B';const i=Math.min(3,Math.floor(Math.log(n)/Math.log(1000)));return (n/1000**i).toLocaleString('id-ID',{maximumFractionDigits:i?2:0})+' '+['B','KB','MB','GB'][i];}
function sizeLabel(m){return m.sizeBytes?`${m.sizeSource==='estimate'?'≈ ':''}${bytes(m.sizeBytes)}`:'Ukuran belum tersedia';}
async function loadLocalCatalog(){
 if(localCatalog.loading)return;
 localCatalog.loading=true;
 if(state.page==='settings'&&state.tab==='summary')refreshPage();
 try{const data=await api('/ollama/catalog',{});Object.assign(localCatalog,data,{loaded:true});
 providers.ollama.options=data.models.map(m=>[m.id,`${m.name} · ${sizeLabel(m)}`]);
 }catch(e){localCatalog.message=String(e.message);localCatalog.connected=false;}
 finally{localCatalog.loading=false;if(state.page==='settings'&&state.tab==='summary')refreshPage();}
}
function beginDownload(id,model){transfers.set(id,{kind:'ollama',status:'running',message:'Menyiapkan unduhan',progress:{model}});downloadsOpen=true;renderDownloads();if(state.page==='settings'&&state.tab==='summary')refreshPage();}
function beginTranscriptionDownload(id,modelId){
 const m=models.find(x=>x.id===modelId);
 const choice=typeof choiceIds!=='undefined'?choiceIds[modelId]:'';
 transfers.set(id,{kind:'model',status:'running',message:'Menyiapkan unduhan model transkripsi…',progress:{model:m?.name||modelId,modelId,choice}});
 downloadsOpen=true;renderDownloads();
 if(state.page==='settings'&&state.tab==='transcription')refreshPage();
}
function activeTranscriptionDownloadId(m){
 const choice=typeof choiceIds!=='undefined'?choiceIds[m.id]:'';
 for(const [id,j] of transfers.entries()){
  if(j.status==='running'&&j.kind==='model'&&(j.progress?.modelId===m.id||j.progress?.choice===choice||j.progress?.model===m.name))return id;
 }
 return '';
}
function isTranscriptionDownloading(m){
 return Boolean(activeTranscriptionDownloadId(m));
}
function activeOllamaDownloadId(m){
 for(const [id,j] of transfers.entries()){
  if(j.status==='running'&&j.kind==='ollama'&&j.progress?.model===m.id)return id;
 }
 return '';
}
function friendlyTransferTitle(j){
 const p=j.progress||{};
 if(j.kind==='model'){
  if(p.modelId){const m=models.find(x=>x.id===p.modelId);if(m)return m.name;}
  if(p.choice&&typeof choiceIds!=='undefined'){
   const found=models.find(x=>choiceIds[x.id]===p.choice);
   if(found)return found.name;
  }
 }
 return p.model||({model:'Model transkripsi',cuda:'Komponen NVIDIA',ollama:'AI lokal'}[j.kind]);
}
function updateDownloadCenter(jobs){
 for(const [id,j] of Object.entries(jobs)){
  if(!['ollama','model','cuda'].includes(j.kind)||dismissedTransfers.has(id))continue;
  // For transcription 'model' jobs, only show the download center when an actual network download is occurring,
  // never when merely loading an already-cached local model from SSD into GPU/CPU memory.
  const isLocalWarmupOnly=j.kind==='model'&&!transfers.has(id)&&!(j.progress&&(Number(j.progress.totalBytes)>0||Number(j.progress.downloadedBytes)>0));
  if(isLocalWarmupOnly)continue;
  if(j.status!=='running'&&transfers.has(id)&&!transferExpiry.has(id)){
   transferExpiry.set(id,setTimeout(()=>{transfers.delete(id);dismissedTransfers.add(id);transferExpiry.delete(id);renderDownloads();},j.status==='error'?12000:5000));
  }
  if(j.status==='running'||transfers.has(id)){
   const prev=transfers.get(id);
   const mergedProgress={...(prev?.progress?.modelId?{modelId:prev.progress.modelId}:{}),...(prev?.progress?.choice?{choice:prev.progress.choice}:{}),...(j.progress||{})};
   transfers.set(id,{...j,progress:Object.keys(mergedProgress).length?mergedProgress:j.progress});
  }
 }
 renderDownloads();
}
function renderDownloads(){
 let el=document.getElementById('download-center');
 if(!el){el=document.createElement('aside');el.id='download-center';el.setAttribute('aria-label','Aktivitas unduhan');document.body.appendChild(el);}
 const entries=[...transfers.entries()];if(!entries.length){el.hidden=true;return;}el.hidden=false;
 const active=entries.filter(([,j])=>j.status==='running').length;
 el.innerHTML=`<button class="download-heading" data-action="toggle-downloads" aria-expanded="${downloadsOpen}">${icon('download')}<strong>${active?`${active} proses berjalan`:'Aktivitas selesai'}</strong>${icon('chevron')}</button>${downloadsOpen?`<div class="download-items">${entries.map(([id,j])=>{
 const p=j.progress||{};const fresh=Date.now()/1000-(p.sampledAt||0)<5;const speed=fresh?p.bytesPerSecond:0;
 return `<div class="transfer"><div class="space-between"><strong>${esc(friendlyTransferTitle(j))}</strong>${j.status!=='running'?`<button class="dismiss" data-action="dismiss-transfer" data-id="${id}" aria-label="Tutup aktivitas">×</button>`:''}</div><span class="transfer-status ${j.status==='error'?'error-text':''}">${esc(j.status==='done'?'Siap digunakan':j.status==='cancelled'?'Unduhan dibatalkan · file sementara dihapus':j.message)}</span>${j.status==='running'?`<progress ${Number.isFinite(p.percent)?`value="${p.percent}"`:''} max="100" aria-label="Progres unduhan"></progress><div class="transfer-metrics"><span>${p.totalBytes?`${bytes(p.downloadedBytes||0)} / ${bytes(p.totalBytes)}`:'Menyiapkan komponen…'}</span><strong>${Number.isFinite(p.percent)?Math.floor(p.percent)+'%':''}</strong></div>${p.totalBytes?`<div class="transfer-metrics"><span>${speed?bytes(speed)+'/s':'Menunggu data kecepatan'}</span><span>${speed&&p.etaSeconds?`≈ ${Math.ceil(p.etaSeconds/60)} menit`:''}</span></div>`:''}${['model','ollama'].includes(j.kind)?`<button class="button small danger transfer-cancel-btn" data-action="cancel-download" data-id="${esc(id)}">${icon('stop')} Batalkan &amp; hapus</button>`:''}`:''}${j.status==='error'&&j.kind==='ollama'?`<button class="button small" data-action="retry-transfer" data-id="${esc(p.model||'')}">Coba lagi</button>`:''}</div>`;
 }).join('')}</div>`:''}`;
}
const baseHomePage=homePage;
homePage=function(){
 const now=new Date();
 const dateLabel=now.toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
 const allDeadlines=Array.isArray(state.deadlines)?state.deadlines.filter(d=>d.status!=='completed'):[];
 const sortedDeadlines=[...allDeadlines].sort((a,b)=>`${a.deadline||''} ${a.time||'23:59'}`.localeCompare(`${b.deadline||''} ${b.time||'23:59'}`));
 const upcoming=sortedDeadlines.slice(0,3);
 const todayStr=now.toISOString().slice(0,10);
 const urgentCount=allDeadlines.filter(d=>d.priority==='tinggi'||(d.deadline&&d.deadline<=todayStr)).length;
 const bulanShort=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
 const renderUpcomingItem=d=>{
  const parts=String(d.deadline||'').split('-');
  const dayNum=parts[2]||'--';
  const monLbl=parts[1]?bulanShort[Math.max(0,Number(parts[1])-1)]||'':'';
  const prio=(d.priority||'sedang').toLowerCase();
  return `<button class="upcoming-mini-item" data-action="page" data-id="deadlines"><div class="upcoming-date-badge"><strong>${esc(dayNum)}</strong><span>${esc(monLbl)}</span></div><div class="upcoming-mini-info"><strong>${esc(d.title||'Tenggat Tugas')}</strong><span>${esc(d.course||'Akademik')} · ${esc(d.time||'23:59')} WIB</span></div><span class="upcoming-prio-dot ${esc(prio)}" title="Prioritas ${esc(prio)}"></span></button>`;
 };
 return `<div class="calm-home">
  <div class="home-top-row">
   <div class="home-greeting">
    <span class="home-date-pill">${icon('calendar')} ${esc(dateLabel)}</span>
    <h1>${state.recording?'Fokus pada percakapan.':'Ruang catatan dan jadwal Anda.'}</h1>
    <p>${state.recording?'Notely sedang merekam dan mengetik transkrip secara langsung.':'Mulai rekaman baru, kelola transkrip, atau susun tenggat tugas.'}</p>
   </div>
   <div class="home-quick-stats">
    <div class="home-stat-chip"><strong>${meetings.length}</strong><span>Total catatan</span></div>
    <div class="home-stat-chip ${urgentCount?'urgent':''}"><strong>${allDeadlines.length}</strong><span>${urgentCount?`${urgentCount} mendesak`:'Tugas aktif'}</span></div>
   </div>
  </div>

  <div class="home-choices home-bento-actions">
   <button class="home-choice featured" data-action="${state.recording?'open-note':'ask-demo'}" data-id="${esc(state.selected||'')}">
    <div>
     <span class="choice-icon">${icon('mic')}</span>
     <strong>${state.recording?'Buka rekaman aktif':'Rekam percakapan'}</strong>
    </div>
    <span class="choice-sub">${state.recording?'Transkripsi langsung sedang berjalan — klik untuk melihat teks':'Tangkap audio komputer & mikrofon dengan transkripsi lokal cepat'}</span>
    <b aria-hidden="true">↗</b>
   </button>
   <div class="home-secondary-stack">
    <button class="home-choice" data-action="import-audio">
     <span class="choice-icon">${icon('upload')}</span>
     <span class="home-choice-copy"><strong>Impor rekaman</strong><span class="choice-sub">Ubah file audio atau video menjadi transkrip & ringkasan</span></span>
     <b aria-hidden="true">↗</b>
    </button>
    <button class="home-choice" data-action="page" data-id="deadlines">
     <span class="choice-icon">${icon('calendar')}</span>
     <span class="home-choice-copy"><strong>Tenggat & jadwal</strong><span class="choice-sub">${allDeadlines.length?`${allDeadlines.length} jadwal aktif tersinkron Google Calendar`:'Kelola kalender tugas atau ekstrak otomatis dengan AI'}</span></span>
     <b aria-hidden="true">↗</b>
    </button>
   </div>
  </div>

  <div class="home-bento-lower">
   <section class="bento-panel">
    <div class="bento-panel-head">
     <h2>Rekaman terakhir</h2>
     <button class="button ghost small" data-action="page" data-id="recordings">Lihat semua ${icon('chevron')}</button>
    </div>
    <div class="recent-notes">${meetings.length?meetings.slice(-4).reverse().map(m=>{const cleanWhen=String(m.when||'').replace(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}:\d{2}).*$/,(_,y,mo,da,hm)=>`${Number(da)} ${bulanShort[Math.max(0,Number(mo)-1)]||mo} ${y} · ${hm}`);return `<button class="recent-note" data-action="open-note" data-id="${esc(m.id)}"><span class="recent-icon">${icon('file')}</span><span><strong>${esc(m.title)}</strong><small>${esc(cleanWhen)}</small></span>${icon('chevron')}</button>`;}).join(''):`<div class="quiet-empty">${icon('notes')}<p>Belum ada rekaman. Mulai dengan rekaman pertama Anda.</p></div>`}</div>
   </section>

   <section class="bento-panel">
    <div class="bento-panel-head">
     <h2>Jadwal terdekat</h2>
     <button class="button ghost small" data-action="page" data-id="deadlines">Buka kalender ${icon('chevron')}</button>
    </div>
    <div class="upcoming-mini-list">${upcoming.length?upcoming.map(renderUpcomingItem).join(''):`<div class="quiet-empty">${icon('calendar')}<p>Belum ada jadwal mendatang. Semua terkendali.</p></div>`}</div>
   </section>
  </div>

  <div class="privacy-foot">${icon('shield')} Transkripsi lokal · Catatan &amp; audio tersimpan privat di komputer Anda</div>
 </div>`;
};
summaryTab=function(){
 const local=state.settings.provider==='ollama';
 const p=providers[state.settings.provider]||providers.ollama;
 const currentCat=state.localModelCategory||'all';
 const allModels=localCatalog.models||[];
 const countAll=allModels.length;
 const countFlagship=allModels.filter(m=>m.category==='flagship').length;
 const countBalanced=allModels.filter(m=>m.category==='balanced').length;
 const countLight=allModels.filter(m=>m.category==='light').length;
 const countInstalled=allModels.filter(m=>m.installed).length;
 const categories=[
  {id:'all',label:'Semua Model',count:countAll},
  {id:'flagship',label:'Paling Cerdas (14B)',count:countFlagship},
  {id:'balanced',label:'Seimbang (7B–9B)',count:countBalanced},
  {id:'light',label:'Ringan & Cepat (2B–4B)',count:countLight},
  {id:'installed',label:'Terpasang',count:countInstalled}
 ];
 const filteredModels=allModels.filter(m=>{
  if(currentCat==='all')return true;
  if(currentCat==='installed')return !!m.installed;
  return m.category===currentCat;
 });
 const storagePath=state.modelStorage||'Folder data Notely';
 const isMoving=state.storageMessage&&state.storageMessage.includes('Memindahkan');
 const hasError=state.storageMessage&&state.storageMessage.toLowerCase().includes('gagal');
 const statusBadge=isMoving?state.storageMessage:(hasError?'Kendala penyimpanan':'Folder Siap');

 return `<div class="section-intro"><span class="eyebrow">MODEL & PRIVASI</span><h2>Ringkasan AI</h2><p>Pilih tempat catatan Anda diproses.</p></div><div class="ai-modes"><button class="ai-mode ${local?'active':''}" data-action="choose-provider" data-id="ollama">${icon('cpu')}<span><strong>AI lokal</strong><small>Di komputer Anda, tanpa API key</small></span><span class="tag">Utama</span></button><button class="ai-mode ${!local?'active':''}" data-action="choose-provider" data-id="gemini">${icon('globe')}<span><strong>Layanan API</strong><small>Hubungkan penyedia pilihan Anda</small></span></button></div>${local?`
  <div class="storage-card">
   <div class="storage-info">
    <div class="storage-icon-wrap">${icon('folder')}</div>
    <div class="storage-meta">
     <div class="storage-title-row">
      <strong>Penyimpanan Model AI</strong>
      <span id="storage-progress" class="storage-status ${hasError?'error':''}">${esc(statusBadge)}</span>
     </div>
     <div class="storage-path-box" title="${esc(storagePath)}">
      <code>${esc(storagePath)}</code>
     </div>
    </div>
   </div>
   <button class="button storage-btn" data-action="choose-storage">${icon('folder')} Pilih folder</button>
  </div>
  <div class="catalog-header"><div><h3>Model AI Lokal</h3><p>${localCatalog.loading?'Memeriksa model dan status…':localCatalog.connected?'Dijalankan langsung di komputer Anda secara privat tanpa internet & gratis.':esc(localCatalog.message)}</p></div><button class="button small" data-action="refresh-local" ${localCatalog.loading?'disabled':''}>${icon('refresh')} Periksa</button></div>
  <div class="model-category-bar" role="tablist" aria-label="Filter kategori model">
   ${categories.map(c=>`<button class="category-pill ${currentCat===c.id?'active':''}" data-action="filter-category" data-id="${c.id}" role="tab" aria-selected="${currentCat===c.id}"><span>${esc(c.label)}</span><span class="category-count">${c.count}</span></button>`).join('')}
  </div>
  <div class="local-model-grid">
   ${filteredModels.length?filteredModels.map(localModelCard).join(''):`<div class="quiet-empty" style="grid-column:1/-1;padding:40px 20px;">${icon('cpu')}<p>Tidak ada model dalam kategori ini.</p></div>`}
  </div>
 `:`
  <div class="setting-card cloud-settings"><div class="field"><label class="field-label" for="cloud-provider">Penyedia API</label><select id="cloud-provider" class="control-select" data-change="cloud-provider">${Object.entries(providers).filter(([id])=>id!=='ollama').map(([id,v])=>`<option value="${id}" ${id===state.settings.provider?'selected':''}>${esc(v.name)}</option>`).join('')}</select></div>
  ${providerKeyGuide(state.settings.provider)}<div class="field"><label class="field-label" for="cloud-model">Model ${esc(p.name)}</label><select id="cloud-model" class="control-select" data-change="summary-model">${p.options.map(([id,label])=>`<option value="${esc(id)}" ${id===state.settings.summaryModel?'selected':''}>${esc(label)}</option>`).join('')}</select></div>
  ${state.settings.summaryModel==='custom'?`<div class="field"><label class="field-label" for="custom-model">ID model</label><input id="custom-model" class="textbox" value="${esc(state.settings.customModel||'')}" placeholder="penyedia/model"></div>`:''}
  ${state.settings.provider==='custom'?`<div class="field"><label class="field-label" for="custom-endpoint">Endpoint</label><input id="custom-endpoint" class="textbox" value="${esc(state.settings.endpoint||'')}" placeholder="https://server.example/v1"></div>`:''}
  ${state.settings.provider==='gemini'?`<label class="field-help"><input type="checkbox" data-setting="geminiFallback" ${state.settings.geminiFallback!==false?'checked':''}> Jika model sibuk, coba hingga 2 model Gemini Flash lain yang tersedia. Penggunaan mengikuti kuota/tarif akun.</label>`:''}<div class="field"><label class="field-label" for="api-key">API key</label><div class="keyinput"><input id="api-key" class="textbox" type="${state.showKey?'text':'password'}" autocomplete="off" value="${esc(state.apiKey)}" placeholder="Masukkan API key"><button data-action="toggle-key" aria-label="Tampilkan atau sembunyikan key">${icon(state.showKey?'eyeoff':'eye')}</button></div><span class="field-help">Key disimpan terenkripsi pada akun Windows ini. Tidak dikirim ke server pembuat Notely.</span></div><div class="space-between"><button class="button" data-action="ai-connection">${icon('refresh')} Muat model</button><button class="button" data-action="test-provider">Tes respons</button><button class="button accent" data-action="save-ai">${icon('check')} Simpan</button></div></div>`}`;
};
function localModelCard(m){
 const chosen=state.settings.summaryModel===m.id;
 const dlJobId=activeOllamaDownloadId(m);
 const downloading=Boolean(dlJobId);
 const catLabel=m.category==='flagship'?'Paling Cerdas':m.category==='balanced'?'Seimbang':m.category==='light'?'Ringan':'Lokal';
 const catClass=m.category==='flagship'?'cat-flagship':m.category==='balanced'?'cat-balanced':'cat-light';
 return `<article class="local-model ${chosen?'chosen':''}">
  <div class="model-top-bar">
   <div class="model-badges">
    <span class="model-glyph">${icon('cpu')}</span>
    <span class="category-tag ${catClass}">${catLabel}</span>
   </div>
   <span class="tag ${m.installed?'tag-installed':downloading?'tag-downloading':'neutral'}">${m.installed?icon('check')+' Terpasang':downloading?'Mengunduh…':'Belum diunduh'}</span>
  </div>
  <div class="model-info">
   <h3>${esc(m.name)}</h3>
   <p>${esc(m.description)}</p>
  </div>
  <div class="model-spec-grid">
   <div class="spec-box"><span class="spec-label">UKURAN</span><strong class="spec-val">${sizeLabel(m)}</strong></div>
   <div class="spec-box"><span class="spec-label">PARAMETER</span><strong class="spec-val">${esc(m.tier)}</strong></div>
   <div class="spec-box"><span class="spec-label">REK. RAM</span><strong class="spec-val spec-ram">${esc(m.ramRec||'8–16 GB')}</strong></div>
   <div class="spec-box"><span class="spec-label">REK. VRAM</span><strong class="spec-val spec-vram">${esc(m.vramRec||'4–6 GB')}</strong></div>
  </div>
  <div class="local-model-actions">
   <button class="button ${chosen?'selected':'accent'}" data-action="select-local" data-id="${esc(m.id)}">${chosen?icon('check')+' Dipilih':'Pilih model'}</button>
   ${m.installed?`<button class="button" data-action="delete-local" data-id="${esc(m.id)}">${icon('trash')} Hapus</button>`:''}
   ${!m.installed?(downloading?`<button class="button danger" data-action="cancel-download" data-id="${esc(dlJobId)}">${icon('stop')} Batalkan</button>`:`<button class="button" data-action="pull-local" data-id="${esc(m.id)}" ${engine.ollamaJob?'disabled':''}>${icon('download')} Unduh</button>`):''}
  </div>
 </article>`;
}
notesPage=function(){const m=getMeeting();const summaryHere=state.selected===engine.summarySession;return `<div class="notes-page focused-notes tabbed-notes ${state.noteTab==='summary'?'summary-view':''}">${state.recording?`<div class="notes-preview-banner"><span class="pulse"></span> Mendengarkan <span id="demo-timer">${ts(state.recordSeconds)}</span></div>`:''}<div class="focus-toolbar"><div class="segmented" role="tablist" aria-label="Tampilan catatan"><button id="tab-transcript" role="tab" aria-controls="panel-transcript" aria-selected="${state.noteTab!=='summary'}" tabindex="${state.noteTab!=='summary'?0:-1}" class="${state.noteTab!=='summary'?'active':''}" data-action="note-tab" data-id="transcript">Transkrip</button><button id="tab-summary" role="tab" aria-controls="panel-summary" aria-selected="${state.noteTab==='summary'}" tabindex="${state.noteTab==='summary'?0:-1}" class="${state.noteTab==='summary'?'active':''}" data-action="note-tab" data-id="summary">Ringkasan</button></div><button class="button small" data-action="recording-info">${icon('headphones')} Audio</button></div><div class="notes-content"><section id="panel-transcript" role="tabpanel" aria-labelledby="tab-transcript" class="transcript-pane" ${state.noteTab==='summary'?'hidden':''}><div class="pane-head"><h2>Transkrip</h2><div class="toolbar-group"><button class="button small" data-action="copy-transcript">${icon('copy')} Salin</button>${m.id!=='empty'&&!state.recording?`<button class="button small" data-action="edit-transcript">${icon('notes')} Edit</button>`:''}</div></div><div class="transcript-list" id="transcript-list">${transcriptList(m)}</div></section><section id="panel-summary" role="tabpanel" aria-labelledby="tab-summary" class="summary-pane" ${state.noteTab!=='summary'?'hidden':''}><div class="summary-model-bar"><span>${esc(providers[state.settings.provider]?.name||'AI Lokal')} · ${esc(state.settings.summaryModel)}</span><button class="button small" data-action="copy-summary" ${m.summary?'':'disabled'}>${icon('copy')} Salin</button><button class="button small ghost" data-action="go-summary" aria-label="Pilih model AI" title="Pilih model AI">${icon('settings')}</button>${state.summaryLoading?'<button class="button danger small" data-action="cancel-summary">'+icon('stop')+' Batalkan</button>':'<button class="button accent small" data-action="generate-summary" '+(state.recording?'disabled':'')+'>'+icon('spark')+' '+(m.summary?'Buat ulang':'Ringkas')+'</button>'}</div>${state.summaryError?`<div class="summary-error" role="alert"><strong>Ringkasan belum berhasil</strong><p>${esc(state.summaryError)}</p><button class="button small" data-action="generate-summary">Coba lagi</button></div>`:''}<div class="summary-scroll" id="summary-scroll">${state.summaryLoading&&summaryHere?`<div class="summary-empty" id="summary-loading-box"><span class="working-orbit">${icon('spark')}</span><h3>Sedang merangkum catatan</h3><p id="summary-progress" role="status" aria-live="polite">Membaca transkrip…</p><button class="button danger small" data-action="cancel-summary" style="margin-top:12px">${icon('stop')} Batalkan ringkasan</button></div><div id="summary-live" class="summary-paper real-summary" style="display:none"></div>`:summaryPaper(m)}</div><div class="context-disclosure prompt-panel"><label class="field-label prompt-label" for="summary-instructions">Prompt AI</label><div class="prompt-composer"><textarea id="summary-instructions" placeholder="Tulis instruksi untuk AI">${esc(m.instructions||'')}</textarea><button class="prompt-send ${state.summaryLoading?'stop':''}" data-action="${state.summaryLoading?'cancel-summary':'generate-summary'}" aria-label="${state.summaryLoading?'Batalkan ringkasan':'Kirim prompt AI'}" title="${state.summaryLoading?'Batalkan ringkasan':'Kirim prompt AI'}" ${state.recording?'disabled':''}>${state.summaryLoading?icon('stop'):'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m21 3-7 18-4-7-7-4 18-7Z" stroke-linejoin="round"/><path d="m10 14 11-11"/></svg>'}</button></div></div></section></div></div>`;};
const previousClick=handleClick;
handleClick=function(action,id){
 if(action==='edit-transcript'){
  const m=getMeeting();modal('Edit transkrip','<textarea id="transcript-editor" class="textbox" style="width:100%;min-height:240px">'+esc(transcriptText(m))+'</textarea>',[['Batal','close-modal',''],['Simpan','save-transcript','accent']]);return;
 }
 if(action==='save-transcript'){
  const text=document.getElementById('transcript-editor')?.value||'';
  return api('/session/edit',{id:getMeeting().id,text}).then(()=>{closeModal();return loadSession(state.selected);}).then(()=>toast('Transkrip disimpan.')).catch(alertError);
 }
 if(action==='note-tab'){return selectNoteTab(id);}
 if(action==='filter-category'){state.localModelCategory=id;refreshPage();return;}
 if(action==='filter-transcription-category'){state.transcriptionCategory=id;refreshPage();return;}
 if(action==='refresh-transcription')return loadTranscriptionSizes(true);
 if(action==='refresh-local')return loadLocalCatalog();
 if(action==='toggle-downloads'){downloadsOpen=!downloadsOpen;return renderDownloads();}
 if(action==='dismiss-transfer'){transfers.delete(id);dismissedTransfers.add(id);clearTimeout(transferExpiry.get(id));transferExpiry.delete(id);return renderDownloads();}
 if(action==='cancel-download'){if(typeof cancelActiveDownload==='function')return cancelActiveDownload(id);return;}
 if(action==='pull-local'){
  id=id||state.settings.summaryModel;
  const m=(localCatalog.models||[]).find(x=>x.id===id);
  state.pendingPullLocal=id;
  return modal('Unduh model AI lokal?',`Notely akan mengunduh <strong>${esc(m?.name||id)}</strong> (sekitar <strong>${esc(m?sizeLabel(m):'')}</strong>) ke penyimpanan lokal. Anda bisa membatalkan kapan saja jika ingin menghemat kuota.`,[['Batal','close-modal',''],['Ya, unduh','confirm-pull-local','accent']]);
 }
 if(action==='confirm-pull-local'){
  closeModal();
  const target=state.pendingPullLocal||state.settings.summaryModel;
  state.settings.provider='ollama';state.settings.summaryModel=target;persistSettings();refreshPage();
  return downloadOllama();
 }
 if(['select-local','retry-transfer'].includes(action)){
  id=id||state.settings.summaryModel;
  state.settings.provider='ollama';state.settings.summaryModel=id;persistSettings();refreshPage();
  if(action!=='select-local')return downloadOllama();return;
 }
 if(action==='generate-summary')state.noteTab='summary';
 const result=previousClick(action,id);
 if((action==='tab'&&id==='summary')||action==='go-summary'||(action==='choose-provider'&&id==='ollama')){
  if(!localCatalog.loaded&&!localCatalog.loading)loadLocalCatalog();
 }
 if(action==='tab'&&id==='transcription'){
  if(!transcriptionCatalogLoaded&&!transcriptionCatalogLoading)loadTranscriptionSizes();
 }
 return result;
};
document.addEventListener('change',e=>{if(e.target.dataset.change==='cloud-provider')handleClick('choose-provider',e.target.value);});
document.addEventListener('input',e=>{if(e.target.id==='custom-endpoint'){state.settings.endpoint=e.target.value;persistSettings();}});
render();

let transcriptionCatalogLoaded=false;
let transcriptionCatalogLoading=false;
async function loadTranscriptionSizes(force=false){
 if(!engine.ready||transcriptionCatalogLoading)return;
 if(transcriptionCatalogLoaded&&!force)return;
 transcriptionCatalogLoading=true;
 if(force&&state.page==='settings'&&state.tab==='transcription')refreshPage();
 let ok=false;
 try{const data=await api('/transcription/catalog',{});
  transcriptionCatalogLoaded=true;
  ok=true;
  for(const m of models){
   const info=data.models.find(x=>x.name===choiceIds[m.id]);
   if(!info)continue;
   if(info.sizeBytes)m.size=bytes(info.sizeBytes);
   if(typeof info.installed==='boolean')m.installed=info.installed;
  }
  const select=document.getElementById('wizard-model');
  if(select)for(const option of select.options){const m=models.find(m=>m.id===option.value);if(m)option.textContent=m.name+' · '+m.size;}
 }catch{if(!force)transcriptionCatalogLoaded=false;}
 finally{
  transcriptionCatalogLoading=false;
  if((ok||force)&&state.page==='settings'&&state.tab==='transcription')refreshPage();
 }
}
function transcriptionModelCard(m){
 const chosen=state.settings.model===m.id;
 const dlJobId=activeTranscriptionDownloadId(m);
 const downloading=Boolean(dlJobId);
 const busy=Boolean(engine.transcriptionDownloadJob||(engine.currentJob&&!engine.backgroundWarmup));
 const catClass=m.category==='multi-pro'?'cat-flagship':m.category==='multi-light'?'cat-balanced':'cat-light';
 const catLabel=m.catLabel||(m.group==='id'?'Khusus Indonesia':'Multibahasa');
 return `<article class="local-model ${chosen?'chosen':''}">
  <div class="model-top-bar">
   <div class="model-badges">
    <span class="model-glyph">${icon(m.group==='id'?'audio':'globe')}</span>
    <span class="category-tag ${catClass}">${esc(catLabel)}</span>
   </div>
   <span class="tag ${m.installed?'tag-installed':downloading?'tag-downloading':'neutral'}">${m.installed?icon('check')+' Terpasang':downloading?'Mengunduh…':'Belum diunduh'}</span>
  </div>
  <div class="model-info">
   <h3>${esc(m.name)}</h3>
   <p>${esc(m.hint)}</p>
  </div>
  <div class="model-spec-grid">
   <div class="spec-box"><span class="spec-label">UKURAN</span><strong class="spec-val">${esc(m.size)}</strong></div>
   <div class="spec-box"><span class="spec-label">KECEPATAN</span><strong class="spec-val">${esc(m.speed)}</strong></div>
   <div class="spec-box"><span class="spec-label">BAHASA</span><strong class="spec-val spec-ram">${esc(m.quality)}</strong></div>
   <div class="spec-box"><span class="spec-label">PERANGKAT</span><strong class="spec-val spec-vram">${esc(m.hwRec||'CPU / GPU')}</strong></div>
  </div>
  <div class="local-model-actions">
   <button class="button ${chosen?'selected':'accent'}" data-action="choose-model" data-id="${esc(m.id)}" ${busy?'disabled':''}>${chosen?icon('check')+' Dipilih':'Pilih model'}</button>
   ${m.installed?`<button class="button" data-action="delete-transcription" data-id="${esc(m.id)}" ${busy?'disabled':''}>${icon('trash')} Hapus</button>`:(downloading?`<button class="button danger" data-action="cancel-download" data-id="${esc(dlJobId)}">${icon('stop')} Batalkan</button>`:`<button class="button" data-action="download-transcription" data-id="${esc(m.id)}" ${busy?'disabled':''}>${icon('download')} Unduh</button>`)}
  </div>
 </article>`;
}
// Offline estimates are shown immediately; live metadata replaces them when available.
transcriptionTab=function(){
 const currentCat=state.transcriptionCategory||'all';
 const countAll=models.length;
 const countId=models.filter(m=>m.category==='id').length;
 const countMultiLight=models.filter(m=>m.category==='multi-light').length;
 const countMultiPro=models.filter(m=>m.category==='multi-pro').length;
 const countInstalled=models.filter(m=>m.installed).length;
 const categories=[
  {id:'all',label:'Semua Model',count:countAll},
  {id:'id',label:'Khusus Indonesia',count:countId},
  {id:'multi-light',label:'Ringan & Seimbang',count:countMultiLight},
  {id:'multi-pro',label:'Akurasi Tinggi',count:countMultiPro},
  {id:'installed',label:'Terpasang',count:countInstalled}
 ];
 const filtered=models.filter(m=>{
  if(currentCat==='all')return true;
  if(currentCat==='installed')return !!m.installed;
  return m.category===currentCat;
 });
 const storagePath=state.modelStorage||'Folder data Notely';
 const isMoving=state.storageMessage&&state.storageMessage.includes('Memindahkan');
 const hasError=state.storageMessage&&state.storageMessage.toLowerCase().includes('gagal');
 const statusBadge=isMoving?state.storageMessage:(hasError?'Kendala penyimpanan':'Folder Siap');
 return `<div class="section-intro"><span class="eyebrow">TRANSKRIPSI &amp; SUARA</span><h2>Model Transkripsi</h2><p>Pilih model AI yang mengubah suara menjadi teks secara lokal di komputer Anda. Anda bisa mengunduh dan berpindah model kapan saja tanpa keluar ke setup awal.</p></div>
  <div class="storage-card">
   <div class="storage-info">
    <div class="storage-icon-wrap">${icon('folder')}</div>
    <div class="storage-meta">
     <div class="storage-title-row">
      <strong>Penyimpanan Model AI</strong>
      <span id="storage-progress" class="storage-status ${hasError?'error':''}">${esc(statusBadge)}</span>
     </div>
     <div class="storage-path-box" title="${esc(storagePath)}">
      <code>${esc(storagePath)}</code>
     </div>
    </div>
   </div>
   <button class="button storage-btn" data-action="choose-storage">${icon('folder')} Pilih folder</button>
  </div>
  <div class="catalog-header"><div><h3>Model Transkripsi Lokal</h3><p>${transcriptionCatalogLoading?'Memeriksa status pemasangan model…':'Dijalankan langsung di komputer Anda tanpa internet. Pilih model baru atau unduh langsung di sini.'}</p></div><button class="button small" data-action="refresh-transcription" ${transcriptionCatalogLoading?'disabled':''}>${icon('refresh')} Periksa</button></div>
  <div class="model-category-bar" role="tablist" aria-label="Filter kategori model transkripsi">
   ${categories.map(c=>`<button class="category-pill ${currentCat===c.id?'active':''}" data-action="filter-transcription-category" data-id="${c.id}" role="tab" aria-selected="${currentCat===c.id}"><span>${esc(c.label)}</span><span class="category-count">${c.count}</span></button>`).join('')}
  </div>
  <div class="local-model-grid">
   ${filtered.length?filtered.map(transcriptionModelCard).join(''):`<div class="quiet-empty" style="grid-column:1/-1;padding:40px 20px;">${icon('audio')}<p>Belum ada model terpasang pada kategori ini.</p></div>`}
  </div>`;
};

// Switch visibility in place: preserve scroll, prompt drafts and live generation.
function selectNoteTab(id){
 if(!['transcript','summary'].includes(id))return;
 if(state.noteTab!==id)clearInstructionDrafts();
 state.noteTab=id;
 document.querySelector('.tabbed-notes')?.classList.toggle('summary-view',id==='summary');
 if(typeof applyDockScale==='function')applyDockScale();
 for(const name of ['transcript','summary']){
  const tab=document.getElementById('tab-'+name),panel=document.getElementById('panel-'+name),active=name===id;
  if(tab){tab.classList.toggle('active',active);tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;}
  if(panel)panel.hidden=!active;
 }
}
document.addEventListener('keydown',e=>{
 if(!e.target.matches('.tabbed-notes [role="tab"]'))return;
 if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
 e.preventDefault();const id=e.key==='Home'?'transcript':e.key==='End'?'summary':state.noteTab==='summary'?'transcript':'summary';
 selectNoteTab(id);document.getElementById('tab-'+id)?.focus();
});

// Keep the prompt disclosure state across page refreshes.
document.addEventListener("toggle",e=>{if(e.target.matches?.(".context-disclosure"))state.promptOpen=e.target.open;},true);

// Instruction drafts belong only to the current view, never to saved summaries.
function clearInstructionDrafts(){
 for(const m of meetings)m.instructions='';
 const input=document.getElementById('summary-instructions');if(input)input.value='';
 state.promptOpen=false;
}
let instructionView=state.page+':'+state.selected;
function syncInstructionView(){
 const next=state.page+':'+state.selected;
 if(next!==instructionView){clearInstructionDrafts();instructionView=next;}
}
const renderBeforeDraftReset=render;
render=function(){syncInstructionView();renderBeforeDraftReset();};
const refreshBeforeDraftReset=refreshPage;
refreshPage=function(){syncInstructionView();refreshBeforeDraftReset();};
document.addEventListener('keydown',e=>{
 if(document.querySelector('#modal-root .modal'))return;
 if(e.target.id!=='summary-instructions'||e.key!=='Enter'||e.shiftKey||e.isComposing)return;
 e.preventDefault();
 if(e.repeat||state.summaryLoading||state.summarySubmitting||state.recording)return;
 getMeeting().instructions=e.target.value;
 handleClick('generate-summary');
});

// Keep keyboard events inside the consent dialog, including held Enter keys.
document.addEventListener('keydown',e=>{
 const confirm=document.querySelector('#modal-root [data-action="confirm-real-summary"]');
 if(!confirm)return;
 const dialog=confirm.closest('.modal');
 if(e.key==='Enter'&&!e.isComposing){
  e.preventDefault();e.stopImmediatePropagation();
  if(!e.repeat){
   if(e.target.closest?.('[data-action="close-modal"]'))closeModal();
   else confirmRealSummary();
  }
 }else if(e.key==='Tab'){
  const buttons=[...dialog.querySelectorAll('button')];
  const i=buttons.indexOf(document.activeElement);
  e.preventDefault();buttons[(i+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus();
 }
},true);
