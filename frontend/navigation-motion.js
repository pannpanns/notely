/* Native 60 FPS GPU-only indicator motion:
   - Text & icons NEVER move or overlap (zero text sliding!)
   - Only dedicated background pills / underlines glide smoothly between active items
   - Page entrance runs ONLY when the actual view changes (zero flicker on clicks/polls) */
let lastNavigationView='';
const prevActive={nav:null,tab:null,seg:null};

function captureRect(el,container){
 if(!el||!container||typeof el.getBoundingClientRect!=='function'||typeof container.getBoundingClientRect!=='function')return null;
 const r=el.getBoundingClientRect();
 const c=container.getBoundingClientRect();
 if(!r.width||!r.height)return null;
 return {
  id:el.dataset?.id||el.id||el.textContent?.trim()||'',
  left:r.left-c.left+(container.scrollLeft||0),
  top:r.top-c.top+(container.scrollTop||0),
  width:r.width,
  height:r.height
 };
}

function snapshotActiveRects(){
 if(typeof document==='undefined')return;
 const navEl=document.querySelector('.sidebar-scroll .navlink.active');
 const navWrap=navEl?.closest?.('.sidebar-scroll');
 prevActive.nav=captureRect(navEl,navWrap);

 const tabEl=document.querySelector('.tabs .tab.active');
 const tabWrap=tabEl?.closest?.('.tabs');
 prevActive.tab=captureRect(tabEl,tabWrap);

 const segEl=document.querySelector('.segmented .active, .gcal-tab-btn.active');
 const segWrap=segEl?.closest?.('.segmented, .gcal-tabs-container');
 prevActive.seg=captureRect(segEl,segWrap);
}

function glideNavPill(prev){
 const nextEl=document.querySelector('.sidebar-scroll .navlink.active');
 const wrap=nextEl?.closest?.('.sidebar-scroll');
 if(!prev||!nextEl||!wrap||typeof nextEl.animate!=='function')return;
 const next=captureRect(nextEl,wrap);
 if(!next||prev.id===next.id)return;
 const dy=prev.top-next.top;
 if(Math.abs(dy)<2)return;
 wrap.querySelectorAll('.nav-glide-pill').forEach(n=>n.remove());
 const pill=document.createElement('span');
 pill.className='nav-glide-pill';
 pill.setAttribute('aria-hidden','true');
 pill.style.cssText=`top:${next.top}px;left:${next.left}px;width:${next.width}px;height:${next.height}px;`;
 wrap.insertBefore(pill,wrap.firstChild);
 nextEl.classList.add('is-gliding');
 const cleanup=()=>{nextEl.classList.remove('is-gliding');pill.remove();};
 const anim=pill.animate(
  [{transform:`translate3d(0,${dy}px,0)`},{transform:'translate3d(0,0,0)'}],
  {duration:200,easing:'cubic-bezier(.22,1,.36,1)'}
 );
 if(anim){anim.onfinish=cleanup;anim.oncancel=cleanup;}else{cleanup();}
}

function glideTabBar(prev){
 const nextEl=document.querySelector('.tabs .tab.active');
 const wrap=nextEl?.closest?.('.tabs');
 if(!prev||!nextEl||!wrap||typeof nextEl.animate!=='function')return;
 const next=captureRect(nextEl,wrap);
 if(!next||prev.id===next.id)return;
 const dx=prev.left-next.left;
 const sx=next.width?prev.width/next.width:1;
 if(Math.abs(dx)<2&&Math.abs(sx-1)<0.02)return;
 wrap.querySelectorAll('.tab-glide-bar').forEach(n=>n.remove());
 const bar=document.createElement('span');
 bar.className='tab-glide-bar';
 bar.setAttribute('aria-hidden','true');
 bar.style.cssText=`left:${next.left}px;width:${next.width}px;`;
 wrap.appendChild(bar);
 nextEl.classList.add('is-gliding');
 const cleanup=()=>{nextEl.classList.remove('is-gliding');bar.remove();};
 const anim=bar.animate(
  [{transform:`translate3d(${dx}px,0,0) scaleX(${sx})`},{transform:'translate3d(0,0,0) scaleX(1)'}],
  {duration:210,easing:'cubic-bezier(.22,1,.36,1)'}
 );
 if(anim){anim.onfinish=cleanup;anim.oncancel=cleanup;}else{cleanup();}
}

function glideSegPill(prev){
 const nextEl=document.querySelector('.segmented .active, .gcal-tab-btn.active');
 const wrap=nextEl?.closest?.('.segmented, .gcal-tabs-container');
 if(!prev||!nextEl||!wrap||typeof nextEl.animate!=='function')return;
 const next=captureRect(nextEl,wrap);
 if(!next||prev.id===next.id)return;
 const dx=prev.left-next.left;
 const sx=next.width?prev.width/next.width:1;
 if(Math.abs(dx)<2&&Math.abs(sx-1)<0.02)return;
 wrap.querySelectorAll('.seg-glide-pill').forEach(n=>n.remove());
 const pill=document.createElement('span');
 pill.className='seg-glide-pill';
 pill.setAttribute('aria-hidden','true');
 pill.style.cssText=`top:${next.top}px;left:${next.left}px;width:${next.width}px;height:${next.height}px;`;
 wrap.insertBefore(pill,wrap.firstChild);
 nextEl.classList.add('is-gliding');
 const cleanup=()=>{nextEl.classList.remove('is-gliding');pill.remove();};
 const anim=pill.animate(
  [{transform:`translate3d(${dx}px,0,0) scaleX(${sx})`},{transform:'translate3d(0,0,0) scaleX(1)'}],
  {duration:190,easing:'cubic-bezier(.22,1,.36,1)'}
 );
 if(anim){anim.onfinish=cleanup;anim.oncancel=cleanup;}else{cleanup();}
}

function animateNavigation(){
 const view=[
  state.page,
  state.page==='settings'?state.tab:'',
  state.page==='notes'?state.selected:'',
  state.page==='recordings'?state.libraryFolder:'',
  state.page==='deadlines'?state.deadlineView:''
 ].join(':');
 const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 if(!reduce){
  glideNavPill(prevActive.nav);
  glideTabBar(prevActive.tab);
  glideSegPill(prevActive.seg);
 }
 if(view===lastNavigationView)return;
 lastNavigationView=view;
 if(reduce)return;
 const page=document.getElementById('main-page');
 const surface=state.page==='settings'
  ? page?.querySelector('.settings-body')
  : state.page==='deadlines'
   ? page?.querySelector('.deadlines-body')
   : page?.firstElementChild;
 surface?.animate?.(
  [
   {opacity:0.45,transform:'translate3d(0,5px,0)'},
   {opacity:1,transform:'translate3d(0,0,0)'}
  ],
  {duration:165,easing:'cubic-bezier(.22,1,.36,1)'}
 );
}

const beforeMotionRender=render;
render=function(){snapshotActiveRects();beforeMotionRender();animateNavigation();};
const beforeMotionRefresh=refreshPage;
refreshPage=function(){snapshotActiveRects();beforeMotionRefresh();animateNavigation();};
if(typeof selectNoteTab==='function'){
 const beforeMotionNoteTab=selectNoteTab;
 selectNoteTab=function(id){
  snapshotActiveRects();
  beforeMotionNoteTab(id);
  const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  if(!reduce)glideSegPill(prevActive.seg);
 };
}
animateNavigation();
